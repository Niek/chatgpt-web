<script lang="ts">
  import Code from './Code.svelte'
  import { onMount } from 'svelte'
  import {
    deleteMessage,
    deleteSummaryMessage,
    truncateFromMessage,
    submitExitingPromptsNow,
    continueMessage,
    updateMessages
  } from './Storage'
  import { getPrice } from './Stats'
  import SvelteMarkdown, { buildUnsupportedHTML } from '@humanspeak/svelte-markdown'
  import type { Message, Chat } from './Types'
  import Fa from 'svelte-fa'
  import {
    faTrash,
    faDiagramPredecessor,
    faDiagramNext,
    faCircleCheck,
    faPaperPlane,
    faEye,
    faEyeSlash,
    faEllipsis,
    faDownload,
    faClipboard
  } from '@fortawesome/free-solid-svg-icons/index'
  import { errorNotice, scrollToMessage } from './Util'
  import { openModal } from './Modals'
  import PromptConfirm from './PromptConfirm.svelte'
  import { getImage } from './ImageStore'
  import { getModelDetail } from './Models'
  import { canContinueReply, isComposing } from './ChatInput'
  import DOMPurify from 'dompurify'

  interface Props {
    message: Message
    chatId: number
    chat: Chat
  }

  const props: Props = $props()

  let chatSettings = $derived(props.chat.settings)

  const isError = $derived(props.message.role === 'error')
  const isSystem = $derived(props.message.role === 'system')
  const isUser = $derived(props.message.role === 'user')
  const isAssistant = $derived(props.message.role === 'assistant')
  const isImage = $derived(props.message.role === 'image')

  // Marked options
  const markdownOptions = {
    gfm: true, // Use GitHub Flavored Markdown
    breaks: true, // Enable line breaks in markdown
    mangle: false // Do not mangle email addresses
  }
  const markdownRenderers = {
    code: Code,
    html: buildUnsupportedHTML()
  }

  type DisplayPart =
    | { type: 'markdown'; content: string }
    | { type: 'svg'; content: string }
    | { type: 'pending'; content: string }

  const svgBlockPattern = /(?:```(?:svg|xml)?\s*)?(<svg\b[\s\S]*?<\/svg\s*>)(?:\s*```)?/gi
  const voidHtmlElements = new Set([
    'area',
    'base',
    'br',
    'col',
    'embed',
    'hr',
    'img',
    'input',
    'link',
    'meta',
    'param',
    'source',
    'track',
    'wbr'
  ])

  const findUnclosedMarkup = (content: string): { index: number; svg: boolean } | undefined => {
    const stack: { name: string; index: number }[] = []
    let index = 0

    while (index < content.length) {
      const tagIndex = content.indexOf('<', index)
      if (tagIndex < 0) break

      if (content.startsWith('<' + '!--', tagIndex)) {
        const commentEnd = content.indexOf('-->', tagIndex + 4)
        if (commentEnd < 0) {
          return {
            index: stack[0]?.index ?? tagIndex,
            svg: stack.some((tag) => tag.name === 'svg')
          }
        }
        index = commentEnd + 3
        continue
      }

      const tagMatch = content.slice(tagIndex).match(/^<\/?([a-z][\w:-]*)/i)
      if (!tagMatch) {
        const suffix = content.slice(tagIndex)
        if (/^<(?:\/?)$/.test(suffix) || (/^<(?:!|\?)/.test(suffix) && !suffix.includes('>'))) {
          return {
            index: stack[0]?.index ?? tagIndex,
            svg: stack.some((tag) => tag.name === 'svg')
          }
        }
        index = tagIndex + 1
        continue
      }

      const tagRemainder = content.slice(tagIndex + tagMatch[0].length)
      if (tagRemainder && !/^(?:\s|>|\/(?:\s*>|\s*$))/.test(tagRemainder)) {
        index = tagIndex + 1
        continue
      }

      let quote = ''
      let tagEnd = -1
      for (let cursor = tagIndex + tagMatch[0].length; cursor < content.length; cursor++) {
        const character = content[cursor]
        if (quote) {
          if (character === quote) quote = ''
        } else if (character === '"' || character === "'") {
          quote = character
        } else if (character === '>') {
          tagEnd = cursor
          break
        }
      }

      const name = tagMatch[1].toLowerCase()
      if (tagEnd < 0) {
        return {
          index: stack[0]?.index ?? tagIndex,
          svg: name === 'svg' || stack.some((tag) => tag.name === 'svg')
        }
      }

      const tag = content.slice(tagIndex, tagEnd + 1)
      if (tag.startsWith('</')) {
        const openIndex = stack.map((openTag) => openTag.name).lastIndexOf(name)
        if (openIndex >= 0) stack.splice(openIndex)
      } else if (!/\/\s*>$/.test(tag) && !voidHtmlElements.has(name)) {
        stack.push({ name, index: tagIndex })
      }
      index = tagEnd + 1
    }

    if (!stack.length) return
    return { index: stack[0].index, svg: stack.some((tag) => tag.name === 'svg') }
  }

  const svgDataUrl = (source: string): string => {
    const sanitized = String(
      DOMPurify.sanitize(source, {
        USE_PROFILES: { svg: true, svgFilters: true },
        FORBID_TAGS: ['script', 'style', 'foreignobject'],
        FORBID_ATTR: ['href', 'xlink:href']
      })
    )
    if (!/^<svg(?:\s|>)/i.test(sanitized)) return ''
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sanitized)}`
  }

  const buildDisplayParts = (content: string, streaming: boolean): DisplayPart[] => {
    if (!isAssistant) return [{ type: 'markdown', content }]

    const pendingMarkup = streaming ? findUnclosedMarkup(content) : undefined
    const renderableContent = pendingMarkup
      ? content.slice(0, pendingMarkup.index).replace(/```(?:html|svg|xml)?\s*$/i, '')
      : content
    const parts: DisplayPart[] = []
    let offset = 0
    for (const match of renderableContent.matchAll(svgBlockPattern)) {
      const index = match.index || 0
      if (index > offset)
        parts.push({ type: 'markdown', content: renderableContent.slice(offset, index) })
      const image = svgDataUrl(match[1])
      parts.push(image ? { type: 'svg', content: image } : { type: 'markdown', content: match[0] })
      offset = index + match[0].length
    }
    if (offset < renderableContent.length)
      parts.push({ type: 'markdown', content: renderableContent.slice(offset) })
    if (pendingMarkup) {
      parts.push({
        type: 'pending',
        content: pendingMarkup.svg ? 'Rendering SVG…' : 'Receiving markup…'
      })
    }
    return parts.length ? parts : [{ type: 'markdown', content: renderableContent }]
  }

  const getDisplayMessage = (): string => {
    const content = props.message.content
    if (isSystem && chatSettings.hideSystemPrompt) {
      const result = content.match(/::NOTE::[\s\S]+?::NOTE::/g)
      return result
        ? result.map((r) => r.replace(/::NOTE::([\s\S]+?)::NOTE::/, '$1')).join('')
        : '(hidden)'
    }
    return content
  }

  let editing = $state(false)
  let original: string
  let draft = $state('')
  const defaultModel = $derived(chatSettings.model)
  let imageUrl = $state('')
  const displayContent = $derived(getDisplayMessage())
  const streaming = $derived(Boolean(props.message.streaming))
  const displayParts = $derived(buildDisplayParts(displayContent, streaming))

  onMount(() => {
    if (props.message?.image) {
      getImage(props.message.image.id).then((i) => {
        imageUrl = `data:${i.mediaType || 'image/png'};base64,${i.b64image}`
      })
    }
  })

  const edit = () => {
    if (props.message.summarized || props.message.streaming || editing) return
    editing = true
    draft = original = props.message.content
    setTimeout(() => {
      const el = document.getElementById('edit-' + props.message.uuid)
      el?.focus()
    }, 0)
  }

  let saveTimer: ReturnType<typeof setTimeout>
  const update = () => {
    clearTimeout(saveTimer)
    saveTimer = setTimeout(doChange, 250)
  }

  const doChange = () => {
    if (props.message.content !== draft) {
      props.message.content = draft
      updateMessages(props.chatId)
    }
  }

  const continueIncomplete = () => {
    editing = false
    truncateFromMessage(props.chatId, props.message.uuid)
    $continueMessage = props.message.uuid
  }

  const exit = () => {
    clearTimeout(saveTimer)
    doChange()
    editing = false
  }

  const keydown = (event: KeyboardEvent) => {
    if (isComposing(event)) return
    if (event.key === 'Escape') {
      if (!editing) return
      event.stopPropagation()
      event.preventDefault()
      draft = original
      exit()
    }
    if (event.ctrlKey && event.key === 'Enter') {
      if (!editing) return
      event.stopPropagation()
      event.preventDefault()
      exit()
      checkTruncate()
      setTimeout(checkTruncate, 10)
    }
  }

  // Double click for mobile support
  let lastTap: number = 0
  const editOnDoubleTap = () => {
    const now: number = new Date().getTime()
    const timesince: number = now - lastTap
    if (timesince < 400 && timesince > 0) {
      edit()
    }
    lastTap = new Date().getTime()
  }

  let waitingForDeleteConfirm: any = $state(0)

  const checkDelete = () => {
    clearTimeout(waitingForTruncateConfirm)
    waitingForTruncateConfirm = 0
    if (!waitingForDeleteConfirm) {
      // wait a second for another click to avoid accidental deletes
      waitingForDeleteConfirm = setTimeout(() => {
        waitingForDeleteConfirm = 0
      }, 1000)
      return
    }
    clearTimeout(waitingForDeleteConfirm)
    waitingForDeleteConfirm = 0
    if (props.message.summarized) {
      // is in a summary, so we're summarized
      errorNotice("Sorry, you can't delete a summarized message")
      return
    }
    if (props.message.summary) {
      // We're linked to messages we're a summary of
      openModal(PromptConfirm, {
        title: 'Delete Summary',
        message:
          '<p>Are you sure you want to delete this summary?</p><p>Your session may be too long to submit again after you do.</p>',
        asHtml: true,
        class: 'is-warning',
        confirmButtonClass: 'is-warning',
        confirmButton: 'Delete Summary',
        onConfirm: () => {
          try {
            deleteSummaryMessage(props.chatId, props.message.uuid)
          } catch (e) {
            errorNotice('Unable to delete summary:', e)
          }
        }
      })
    } else {
      try {
        deleteMessage(props.chatId, props.message.uuid)
      } catch (e) {
        errorNotice('Unable to delete:', e)
      }
    }
  }

  let waitingForTruncateConfirm: any = $state(0)

  const checkTruncate = () => {
    clearTimeout(waitingForDeleteConfirm)
    waitingForDeleteConfirm = 0
    if (!waitingForTruncateConfirm) {
      // wait a second for another click to avoid accidental deletes
      waitingForTruncateConfirm = setTimeout(() => {
        waitingForTruncateConfirm = 0
      }, 1000)
      return
    }
    clearTimeout(waitingForTruncateConfirm)
    waitingForTruncateConfirm = 0
    if (props.message.summarized) {
      // is in a summary, so we're summarized
      errorNotice("Sorry, you can't truncate a summarized message")
      return
    }
    try {
      truncateFromMessage(props.chatId, props.message.uuid)
      $submitExitingPromptsNow = true
    } catch (e) {
      errorNotice('Unable to delete:', e)
    }
  }

  const setSuppress = (value: boolean) => {
    if (props.message.summarized) {
      // is in a summary, so we're summarized
      errorNotice("Sorry, you can't suppress a summarized message")
      return
    }
    props.message.suppress = value
    updateMessages(props.chatId)
  }

  const downloadImage = () => {
    const filename = (
      props.message?.content || `${props.chat.name}-image-${props.message?.image?.id}`
    )
      .replace(/([^a-z0-9- ]|\.)+/gi, '_')
      .trim()
      .slice(0, 80)
    const a = document.createElement('a')
    a.download = `${filename}.png`
    a.href = imageUrl
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  const editOnKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      edit()
    }
  }
</script>

<article
  id={'message-' + props.message.uuid}
  class={[
    'message chat-message',
    {
      'is-info': isUser,
      'is-success': isAssistant || isImage,
      'is-warning': isSystem,
      'is-danger': isError,
      'user-message': isUser || isSystem,
      'assistant-message': isError || isAssistant || isImage,
      summarized: props.message.summarized,
      suppress: props.message.suppress,
      editing: editing,
      streaming: props.message.streaming,
      incomplete: props.message.finish_reason === 'length'
    }
  ]}
>
  <div class="message-body content">
    {#if editing}
      <form
        class="message-edit"
        onsubmit={(event) => {
          event.preventDefault()
          update()
        }}
      >
        <div
          id={'edit-' + props.message.uuid}
          class="message-editor"
          bind:innerText={draft}
          contenteditable
          oninput={update}
          onblur={exit}
          onkeydown={keydown}
          role="textbox"
          tabindex="0"
          aria-label="Edit message"
        ></div>
      </form>
      {#if imageUrl}
        <img src={imageUrl} alt="" />
      {/if}
    {:else}
      <div
        class="message-display"
        ontouchend={editOnDoubleTap}
        ondblclick={(event) => {
          event.preventDefault()
          edit()
        }}
        onkeydown={editOnKeydown}
        role="button"
        tabindex="0"
        aria-label="Edit message"
      >
        {#if props.message.summary && !props.message.summary.length}
          <p><b>Summarizing...</b></p>
        {/if}
        {#each displayParts as part}
          {#if part.type === 'svg'}
            <img class="generated-svg" src={part.content} alt="Generated SVG" />
          {:else if part.type === 'pending'}
            <p class="streaming-markup">{part.content}</p>
          {:else}
            <SvelteMarkdown
              source={part.content}
              options={markdownOptions}
              renderers={markdownRenderers}
            />
          {/if}
        {/each}
        {#if imageUrl}
          <img src={imageUrl} alt="" />
        {/if}
      </div>
    {/if}
    {#if isSystem}
      <p class="is-size-7 message-note">System Prompt</p>
    {:else if props.message.usage}
      <p class="is-size-7 message-note">
        <em>
          {getModelDetail(props.message.model || '').label || props.message.model || defaultModel}
        </em>
        using <span class="has-text-weight-bold">{props.message.usage.total_tokens}</span> tokens ~=
        <span class="has-text-weight-bold">
          ${getPrice(props.message.usage, props.message.model || defaultModel).toFixed(6)}
        </span>
      </p>
    {/if}
  </div>
  <div class="tool-drawer-mask"></div>
  <div class="tool-drawer">
    <div class="button-pack">
      {#if canContinueReply(props.message)}
        <button
          type="button"
          title="Continue "
          class="msg-incomplete button is-small"
          onclick={() => {
            continueIncomplete()
          }}
        >
          <span class="icon"><Fa icon={faEllipsis} /></span>
        </button>
      {/if}
      {#if props.message.summarized}
        <button
          type="button"
          title="Jump to summary"
          class="msg-summary button is-small"
          onclick={() => {
            scrollToMessage(props.message.summarized)
          }}
        >
          <span class="icon"><Fa icon={faDiagramNext} /></span>
        </button>
      {/if}
      {#if props.message.summary}
        <button
          type="button"
          title="Jump to summarized"
          class="msg-summarized button is-small"
          onclick={() => {
            scrollToMessage(props.message.summary)
          }}
        >
          <span class="icon"><Fa icon={faDiagramPredecessor} /></span>
        </button>
      {/if}
      {#if !props.message.summarized}
        <button
          type="button"
          title="Delete this message"
          class="msg-delete button is-small"
          onclick={() => {
            checkDelete()
          }}
        >
          {#if waitingForDeleteConfirm}
            <span class="icon"><Fa icon={faCircleCheck} /></span>
          {:else}
            <span class="icon"><Fa icon={faTrash} /></span>
          {/if}
        </button>
      {/if}
      {#if !isImage && !props.message.summarized && !isError}
        <button
          type="button"
          title="Truncate from here and send"
          class="msg-truncate button is-small"
          onclick={() => {
            checkTruncate()
          }}
        >
          {#if waitingForTruncateConfirm}
            <span class="icon"><Fa icon={faCircleCheck} /></span>
          {:else}
            <span class="icon"><Fa icon={faPaperPlane} /></span>
          {/if}
        </button>
      {/if}
      {#if !isImage && !props.message.summarized && !isSystem && !isError}
        <button
          type="button"
          title={(props.message.suppress ? 'Uns' : 'S') + 'uppress message from submission'}
          class="msg-supress button is-small"
          onclick={() => {
            setSuppress(!props.message.suppress)
          }}
        >
          {#if props.message.suppress}
            <span class="icon"><Fa icon={faEye} /></span>
          {:else}
            <span class="icon"><Fa icon={faEyeSlash} /></span>
          {/if}
        </button>
      {/if}
      {#if !isImage}
        <button
          type="button"
          title="Copy to Clipboard"
          class="msg-image button is-small"
          onclick={() => {
            navigator.clipboard.writeText(props.message.content)
          }}
        >
          <span class="icon"><Fa icon={faClipboard} /></span>
        </button>
      {/if}
      {#if imageUrl}
        <button
          type="button"
          title="Download Image"
          class="msg-image button is-small"
          onclick={() => {
            downloadImage()
          }}
        >
          <span class="icon"><Fa icon={faDownload} /></span>
        </button>
      {/if}
    </div>
  </div>
</article>

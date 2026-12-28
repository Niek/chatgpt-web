<script lang="ts">
  import {
    saveChatStore,
    chatsStorage,
    chatSessions,
    globalStorage,
    getChat,
    addMessage,
    updateChatSettings,
    checkStateChange,
    showSetChatSettings,
    submitExitingPromptsNow,
    continueMessage,
    getLatestKnownModel,
    getMessage,
    currentChatMessages,
    setCurrentChat,
    currentChatId
  } from './Storage'
  import { type Chat, type Message } from './Types'
  import Prompts from './Prompts.svelte'
  import Messages from './Messages.svelte'
  import { restartProfile } from './Profiles'
  import { onMount, onDestroy, untrack } from 'svelte'
  import Fa from 'svelte-fa'
  import {
    faArrowUpFromBracket,
    faPaperPlane,
    faGear,
    faPenToSquare,
    faMicrophone,
    faLightbulb,
    faCommentSlash,
    faCircleCheck
  } from '@fortawesome/free-solid-svg-icons/index'
  import { v4 as uuidv4 } from 'uuid'
  import { getPrice } from './Stats'
  import { autoGrowInputOnEvent, scrollToBottom, sizeTextElements } from './Util'
  import ChatSettingsModal from './ChatSettingsModal.svelte'
  import Footer from './Footer.svelte'
  import { openModal } from './Modals'
  import PromptInput from './PromptInput.svelte'
  import { ChatRequest } from './ChatRequest.svelte'
  import { getModelDetail } from './Models'
  import { canContinueReply, shouldSendMessage } from './ChatInput'
  import { shouldSuggestTitle } from './ChatHistory'

  let { params = { chatId: '' } } = $props()
  const chatId = $derived(parseInt(params.chatId))

  let chatRequest = $state(new ChatRequest())
  const sessionKey = (chat: Chat) => $chatSessions.get(chat) ?? chat
  let suggestingFor = $state.raw<Chat | symbol>()
  let input = $state<HTMLTextAreaElement>()!
  interface Recognizer {
    start(): void
    stop(): void
    onstart: () => void
    onresult: (event: { results: SpeechRecognitionResultList }) => void
  }
  let recognition = $state<Recognizer>()
  let recording = $state(false)
  let lastSubmitRecorded = false
  let initializedChatId = 0

  // The persisted store updates chats in place, including the name and usage totals.
  const chatIndex = $derived($chatsStorage.findIndex((chat) => chat.id === chatId))
  const chat = () => $chatsStorage[chatIndex]
  let settingsModal = $state<ReturnType<typeof ChatSettingsModal>>()!

  $effect(() => {
    // Listen to the stores here so queued actions run after the DOM is ready.
    const pending = $showSetChatSettings || $submitExitingPromptsNow || $continueMessage
    const session = chat()
    if (!session || !(pending || ($checkStateChange && session.startSession))) return
    const timer = setTimeout(async () => {
      if (session.startSession) {
        await restartProfile(session.id)
        if (session !== chat()) return
        if (session.startSession) {
          session.startSession = false
          saveChatStore()
          // Auto start the session
          submitForm(false, true)
        }
      }
      if ($showSetChatSettings) {
        $showSetChatSettings = false
        settingsModal.show()
      }
      if ($submitExitingPromptsNow) {
        $submitExitingPromptsNow = false
        submitForm(false, true)
      }
      if ($continueMessage) {
        const message = getMessage(chatId, $continueMessage)
        $continueMessage = ''
        if (message && $currentChatMessages.indexOf(message) === $currentChatMessages.length - 1) {
          submitForm(lastSubmitRecorded, true, message)
        }
      }
    })
    return () => clearTimeout(timer)
  })

  $effect(() => {
    if ($currentChatId) scrollToBottom()
  })

  setCurrentChat(0)

  const initializeRecognition = () => {
    const browser = window as Window & {
      SpeechRecognition?: new () => Recognizer
      webkitSpeechRecognition?: new () => Recognizer
    }
    const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition
    if (!Recognition) return
    const recognizer = new Recognition()
    recognition = recognizer
    recognizer.onstart = () => {
      recording = true
    }
    recognizer.onresult = (event) => {
      // Stop speech recognition, submit the form and remove the pulse
      const last = event.results.length - 1
      const text = event.results[last][0].transcript
      input.value = text
      recognizer.stop()
      recording = false
      submitForm(true)
    }
  }

  const initializeChat = async (nextChatId: number) => {
    if (!nextChatId || initializedChatId === nextChatId) return

    initializedChatId = nextChatId
    chatRequest.controller.abort()
    ttsStop()

    updateChatSettings(nextChatId)
    const nextChat = $chatsStorage.find((storedChat) => storedChat.id === nextChatId)
    if (!nextChat) return

    setCurrentChat(nextChatId)

    const nextChatRequest = new ChatRequest()
    chatRequest = nextChatRequest
    await nextChatRequest.setChat(nextChat)
    if (chatRequest !== nextChatRequest) return

    nextChat.lastAccess = Date.now()
    saveChatStore()
    $checkStateChange++

    focusInput()

    if (nextChat.startSession) {
      await restartProfile(nextChatId)
      if (nextChat.startSession) {
        nextChat.startSession = false
        saveChatStore()
        // Auto start the session
        setTimeout(() => {
          submitForm(false, true)
        }, 0)
      }
    }
  }

  $effect(() => {
    if (chatIndex >= 0 && chatId) {
      untrack(() => initializeChat(chatId))
    }
  })

  onDestroy(() => {
    chatRequest.controller.abort()
    ttsStop()
  })

  onMount(initializeRecognition)

  $effect(() => {
    if (input) sizeTextElements()
  })

  const focusInput = () => {
    if (!input) return
    input.focus()
    scrollToBottom()
  }

  const addNewMessage = () => {
    if (chatRequest.updating) return
    let inputMessage: Message
    const lastMessage = $currentChatMessages[$currentChatMessages.length - 1]
    const uuid = uuidv4()
    if ($currentChatMessages.length === 0) {
      inputMessage = { role: 'system', content: input.value, uuid }
    } else if (lastMessage && lastMessage.role === 'user') {
      inputMessage = { role: 'assistant', content: input.value, uuid }
    } else {
      inputMessage = { role: 'user', content: input.value, uuid }
    }
    addMessage(chatId, inputMessage)

    // Clear the input value
    input.value = ''
    focusInput()
  }

  const ttsStart = (text: string, recorded: boolean) => {
    // Use TTS to read the response, if query was recorded
    if (recorded && 'SpeechSynthesisUtterance' in window) {
      const utterance = new SpeechSynthesisUtterance(text)
      window.speechSynthesis.speak(utterance)
    }
  }

  const ttsStop = () => {
    if ('SpeechSynthesisUtterance' in window) {
      window.speechSynthesis.cancel()
    }
  }

  let waitingForCancel: any = $state(0)

  const cancelRequest = () => {
    if (!waitingForCancel) {
      // wait a second for another click to avoid accidental cancel
      waitingForCancel = setTimeout(() => {
        waitingForCancel = 0
      }, 1000)
      return
    }
    clearTimeout(waitingForCancel)
    waitingForCancel = 0
    chatRequest.controller.abort()
  }

  const submitForm = async (
    recorded: boolean = false,
    skipInput: boolean = false,
    fillMessage: Message | undefined = undefined
  ): Promise<void> => {
    // Compose the system prompt message if there are no messages yet - disabled for now
    if (chatRequest.updating) return

    lastSubmitRecorded = recorded

    if (!skipInput) {
      chat().sessionStarted = true
      saveChatStore()
      if (input.value !== '') {
        // Compose the input message
        const inputMessage: Message = { role: 'user', content: input.value, uuid: uuidv4() }
        addMessage(chatId, inputMessage)
      } else if (!fillMessage) {
        const last = $currentChatMessages.at(-1)
        const model = chat().settings.model
        if (
          last &&
          canContinueReply(last) &&
          (last.model === model || last.model === getLatestKnownModel(model))
        ) {
          fillMessage = last
        }
      }

      // Clear the input value
      input.value = ''
      input.blur()

      // Resize back to single line height
      input.style.height = 'auto'
    }
    focusInput()

    const session = chat()
    const key = sessionKey(session)
    const request = chatRequest
    const originalName = session.name
    const autoTitle =
      !fillMessage &&
      shouldSuggestTitle(session, $currentChatMessages, $globalStorage.autoTitleAfter)
    request.updating = true
    request.updatingMessage = ''

    let doScroll = true
    let didScroll = false

    const checkUserScroll = (e: Event) => {
      const el = e.target as HTMLElement
      if (el && e.isTrusted && didScroll) {
        // from user
        doScroll = window.innerHeight + window.scrollY + 10 >= document.body.offsetHeight
      }
    }

    window.addEventListener('scroll', checkUserScroll)

    try {
      const response = await request.sendRequest($currentChatMessages, {
        chat: session,
        autoAddMessages: true, // Auto-add and update messages in array
        streaming: session.settings.stream,
        fillMessage,
        onMessageChange: (messages) => {
          if (doScroll) scrollToBottom(true)
          didScroll = !!messages[0]?.content
        }
      })
      const [message] = await response.promiseToFinish()
      if (request === chatRequest && message) {
        ttsStart(message.content, recorded)
        if (
          autoTitle &&
          message.role === 'assistant' &&
          message.content?.trim() &&
          message.finish_reason !== 'abort' &&
          session === chat() &&
          sessionKey(session) === key &&
          session.name === originalName
        ) {
          void suggestName(true)
        }
      }
    } catch (e) {
      console.error(e)
    }

    window.removeEventListener('scroll', checkUserScroll)

    request.updating = false
    request.updatingMessage = ''

    if (request === chatRequest) focusInput()
  }

  const suggestName = async (automatic = false): Promise<void> => {
    const session = chat()
    const key = sessionKey(session)
    if (suggestingFor === key) return
    suggestingFor = key
    const isCurrent = () => getChat(session.id) === session && sessionKey(session) === key
    const originalName = session.name
    // Automatic suggestions can finish while the user is sending the next prompt.
    const request = automatic ? new ChatRequest() : chatRequest
    const suggestMessage: Message = {
      role: 'user',
      content:
        "Using appropriate language, please tell me a short 6 word summary of this conversation's topic for use as a book title. Only respond with the summary.",
      uuid: uuidv4()
    }

    const suggestMessages = $currentChatMessages.slice(0, 10).map((message) => ({ ...message }))
    suggestMessages.push(suggestMessage)

    try {
      if (automatic) await request.setChat(session)
      request.updating = true
      request.updatingMessage = 'Getting suggestion for chat name...'
      const response = await request.sendRequest(suggestMessages, {
        chat: session,
        autoAddMessages: false,
        streaming: false,
        summaryRequest: true
      })
      const [suggestion] = await response.promiseToFinish()
      if (!isCurrent() || session.name !== originalName) return
      const name = suggestion?.content
        ?.trim()
        .split(/\s+/)
        .slice(0, 8)
        .join(' ')
        .replace(/^[^\p{L}\p{N}!?]+|[^\p{L}\p{N}!?]+$/gu, '')
      if (name) {
        session.name = name
        saveChatStore()
      }
    } catch (error) {
      if (!automatic && isCurrent() && !request.controller.signal.aborted) {
        addMessage(session.id, {
          role: 'error',
          content: `Unable to get suggested name: ${error}`,
          uuid: uuidv4()
        })
      }
    } finally {
      if (suggestingFor === key) suggestingFor = undefined
      request.updating = false
      request.updatingMessage = ''
    }
  }

  function promptRename() {
    openModal(PromptInput, {
      title: 'Enter Name for Chat',
      label: 'Name',
      value: chat().name,
      class: 'is-info',
      onSubmit: (value) => {
        chat().name = (value || '').trim() || chat().name
        saveChatStore()
        $checkStateChange++
      }
    })
  }

  const recordToggle = () => {
    ttsStop()
    if (chatRequest.updating) return
    // Check if already recording - if so, stop - else start
    if (recording) {
      recognition?.stop()
      recording = false
    } else {
      recognition?.start()
    }
  }
</script>

{#if chat()}
  <ChatSettingsModal {chatId} bind:this={settingsModal} />
  <div class="chat-page" style="--running-totals: {Object.entries(chat().usage || {}).length}">
    <div class="chat-content">
      <nav class="chat-header subtitle is-5 is-flex is-align-items-center">
        <span class="is-clipped" title={chat().name}>{chat().name || `Chat ${chatId}`}</span>
        <button type="button" class="greyscale ml-2 p-1" title="Rename chat" onclick={promptRename}>
          <Fa icon={faPenToSquare} />
        </button>
        <button
          type="button"
          class="greyscale ml-2 p-1"
          title="Suggest a chat name"
          disabled={!!chatRequest.updating || suggestingFor === sessionKey(chat())}
          onclick={() => suggestName()}
        >
          {#if suggestingFor === sessionKey(chat())}
            <span class="chat-spinner"></span>
          {:else}
            <Fa icon={faLightbulb} />
          {/if}
        </button>
      </nav>

      <Messages {chatId} chat={chat()} />

      {#if chatRequest.updating === true || $currentChatId === 0}
        <article class="message is-success assistant-message">
          <div class="message-body content">
            <span class="chat-spinner"></span>
            <span>{chatRequest.updatingMessage}</span>
          </div>
        </article>
      {/if}

      {#if
        $currentChatId !== 0 &&
        ($currentChatMessages.length === 0 ||
          ($currentChatMessages.length === 1 && $currentChatMessages[0].role === 'system'))
      }
        <Prompts {input} />
      {/if}
    </div>
    <Footer class="prompt-input-container" strongMask={true}>
      <form
        class="field has-addons has-addons-right is-align-items-flex-end"
        onsubmit={(event) => {
          event.preventDefault()
          submitForm()
        }}
      >
        <p class="control is-expanded">
          <textarea
            class="input is-info is-focused chat-input auto-size"
            placeholder="[{chat().settings.model}] Type your message here..."
            rows="1"
            onkeydown={(e) => {
              if (shouldSendMessage(e, $globalStorage.ctrlEnterToSend)) {
                e.stopPropagation()
                submitForm()
                e.preventDefault()
              }
            }}
            oninput={(e) => autoGrowInputOnEvent(e)}
            bind:this={input}
          ></textarea>
        </p>
        <p class={['control mic', { 'is-hidden': !recognition }]}>
          <button
            class={['button', { 'is-disabled': chatRequest.updating, 'is-pulse': recording }]}
            type="button"
            onclick={() => recordToggle()}
          >
            <span class="icon"><Fa icon={faMicrophone} /></span>
          </button>
        </p>
        <p class="control settings">
          <button
            title="Chat/Profile Settings"
            class="button"
            type="button"
            onclick={() => settingsModal.show()}
          >
            <span class="icon"><Fa icon={faGear} /></span>
          </button>
        </p>
        <p class="control queue">
          <button
            title="Queue message, don't send yet"
            class={['button is-ghost', { 'is-disabled': chatRequest.updating }]}
            type="button"
            onclick={() => addNewMessage()}
          >
            <span class="icon"><Fa icon={faArrowUpFromBracket} /></span>
          </button>
        </p>
        {#if chatRequest.updating}
          <p class="control send">
            <button
              title="Cancel Response"
              class="button is-danger"
              type="button"
              onclick={cancelRequest}
            >
              <span class="icon">
                {#if waitingForCancel}
                  <Fa icon={faCircleCheck} />
                {:else}
                  <Fa icon={faCommentSlash} />
                {/if}
              </span>
            </button>
          </p>
        {:else}
          <p class="control send">
            <button title="Send" class="button is-info" type="submit">
              <span class="icon"><Fa icon={faPaperPlane} /></span>
            </button>
          </p>
        {/if}
      </form>
      <div class="content has-text-centered running-total-container">
        {#each Object.entries(chat().usage || {}) as [model, usage]}
          <p class="is-size-7 running-totals">
            <em>{getModelDetail(model || '').label || model}</em> total
            <span class="has-text-weight-bold">{usage.total_tokens}</span> tokens ~=
            <span class="has-text-weight-bold">${getPrice(usage, model).toFixed(6)}</span>
          </p>
        {/each}
      </div>
    </Footer>
  </div>
{/if}

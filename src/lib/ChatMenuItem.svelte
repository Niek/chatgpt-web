<script lang="ts">
  import { replace } from 'svelte-spa-router'
  import type { Chat } from './Types'
  import { apiKeyStorage, deleteChat, pinMainMenu, saveChatStore } from './Storage'
  import Fa from 'svelte-fa'
  import { faTrash, faCircleCheck, faPencil } from '@fortawesome/free-solid-svg-icons/index'
  import { faMessage } from '@fortawesome/free-regular-svg-icons/index'

  interface Props {
    chat: Chat
    activeChatId: number | undefined
    prevChat: Chat | undefined
    nextChat: Chat | undefined
  }

  const props: Props = $props()

  let editing: boolean = $state(false)
  let draft = $state('')

  let waitingForConfirm: any = $state(0)

  const keydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      event.preventDefault()
      editing = false
    }
    if (event.key === 'Tab' || event.key === 'Enter') {
      event.stopPropagation()
      event.preventDefault()
      update()
    }
  }

  const update = () => {
    if (!editing) return
    editing = false
    if (!draft.trim() || draft === props.chat.name) return
    props.chat.name = draft.trim()
    saveChatStore()
  }

  const delChat = () => {
    if (!waitingForConfirm) {
      // wait a second for another click to avoid accidental deletes
      waitingForConfirm = setTimeout(() => {
        waitingForConfirm = 0
      }, 1000)
      return
    }
    clearTimeout(waitingForConfirm)
    waitingForConfirm = 0
    if (props.activeChatId === props.chat.id) {
      const newChat = props.nextChat || props.prevChat
      if (!newChat) {
        // No other chats, clear all and go to home
        replace('/').then(() => {
          deleteChat(props.chat.id)
        })
      } else {
        // Delete the current chat and go to the max chatId
        replace(`/chat/${newChat.id}`).then(() => {
          deleteChat(props.chat.id)
        })
      }
    } else {
      deleteChat(props.chat.id)
    }
  }

  const edit = () => {
    draft = props.chat.name || `Chat ${props.chat.id}`
    editing = true
    setTimeout(() => {
      const el = document.getElementById(`chat-menu-item-${props.chat.id}`)
      el?.focus()
    }, 0)
  }
</script>

<li>
  {#if editing}
    <div
      id="chat-menu-item-{props.chat.id}"
      class="chat-name-editor"
      onkeydown={keydown}
      contenteditable
      bind:innerText={draft}
      onblur={update}
      role="textbox"
      tabindex="0"
      aria-label="Edit chat name"
    ></div>
  {:else}
    <div class="chat-menu-item-wrap">
      <a
        href={`#/chat/${props.chat.id}`}
        class={[
          'chat-menu-item',
          {
            'is-waiting': waitingForConfirm,
            'is-disabled': !$apiKeyStorage,
            'is-active': props.activeChatId === props.chat.id
          }
        ]}
        onclick={() => {
          $pinMainMenu = false
        }}
      >
        <span class="chat-item-name">
          <Fa class="mr-2 chat-icon" size="xs" icon={faMessage} />{props.chat.name ||
            `Chat ${props.chat.id}`}
        </span>
      </a>
      <div class="chat-menu-actions">
        {#if waitingForConfirm}
          <button
            type="button"
            class="is-hidden px-1 py-0 has-text-weight-bold delete-button"
            onclick={delChat}
            aria-label="Confirm delete chat"
          >
            <Fa icon={faCircleCheck} />
          </button>
        {:else}
          <button
            type="button"
            class="is-hidden px-1 py-0 has-text-weight-bold edit-button"
            onclick={edit}
            aria-label="Rename chat"
          >
            <Fa icon={faPencil} />
          </button>
          <button
            type="button"
            class="is-hidden px-1 py-0 has-text-weight-bold delete-button"
            onclick={delChat}
            aria-label="Delete chat"
          >
            <Fa icon={faTrash} />
          </button>
        {/if}
      </div>
    </div>
  {/if}
</li>

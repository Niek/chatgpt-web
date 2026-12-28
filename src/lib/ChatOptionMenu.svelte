<script lang="ts">
  import Fa from 'svelte-fa'
  import {
    faGear,
    faTrash,
    faClone,
    faEllipsis,
    faDownload,
    faUpload,
    faEraser,
    faRotateRight,
    faSquarePlus,
    faKey,
    faFileExport,
    faTrashCan,
    faEye,
    faEyeSlash
  } from '@fortawesome/free-solid-svg-icons/index'
  import {
    faSquareMinus,
    faSquarePlus as faSquarePlusOutline
  } from '@fortawesome/free-regular-svg-icons/index'
  import {
    apiKeyStorage,
    addChatFromJSON,
    chatsStorage,
    checkStateChange,
    clearChats,
    clearMessages,
    copyChat,
    globalStorage,
    setGlobalSettingValueByKey,
    showSetChatSettings,
    pinMainMenu,
    getChat,
    deleteChat,
    saveChatStore,
    saveCustomProfile
  } from './Storage'
  import { exportAsMarkdown, exportChatAsJSON } from './Export'
  import { newNameForProfile, restartProfile } from './Profiles'
  import { replace } from 'svelte-spa-router'
  import { fromAction } from 'svelte/attachments'
  import { clickOutside } from 'svelte-use-click-outside'
  import { openModal } from './Modals'
  import PromptConfirm from './PromptConfirm.svelte'
  import {
    startNewChatWithWarning,
    startNewChatFromChatId,
    errorNotice,
    encodeHTMLEntities
  } from './Util'
  import type { ChatSettings } from './Types'

  export const show = (showHide: boolean = true) => {
    showChatMenu = showHide
  }
  interface Props {
    chatId: any
    style?: string
  }

  let { chatId, style = 'is-right' }: Props = $props()

  let sortedChats = $derived($chatsStorage.toSorted((a, b) => b.id - a.id))

  let showChatMenu = $state(false)
  let chatFileInput: HTMLInputElement
  let profileFileInput: HTMLInputElement

  const importChatFromFile = (e) => {
    close()
    const image = e.target.files[0]
    e.target.value = null
    const reader = new FileReader()
    reader.readAsText(image)
    reader.onload = (e) => {
      const json = (e.target || {}).result as string
      addChatFromJSON(json)
    }
  }

  const delChat = () => {
    close()
    openModal(PromptConfirm, {
      title: 'Delete Chat',
      message: 'Are you sure you want to delete this chat?',
      class: 'is-warning',
      confirmButtonClass: 'is-warning',
      confirmButton: 'Delete Chat',
      onConfirm: () => {
        const thisChat = getChat(chatId)
        const thisIndex = sortedChats.indexOf(thisChat)
        const prevChat = sortedChats[thisIndex - 1]
        const nextChat = sortedChats[thisIndex + 1]
        const newChat = nextChat || prevChat
        if (!newChat) {
          // No other chats, clear all and go to home
          replace('/').then(() => {
            deleteChat(chatId)
          })
        } else {
          // Delete the current chat and go to the max chatId
          replace(`/chat/${newChat.id}`).then(() => {
            deleteChat(chatId)
          })
        }
      }
    })
  }

  const confirmClearChats = () => {
    if (!sortedChats.length) return
    close()
    openModal(PromptConfirm, {
      title: 'Delete ALL Chat',
      message: 'Are you sure you want to delete ALL of your chats?',
      class: 'is-danger',
      confirmButtonClass: 'is-danger',
      confirmButton: 'Delete ALL',
      onConfirm: () => {
        replace('/').then(() => {
          deleteChat(chatId)
        })
        clearChats()
      }
    })
  }

  const close = () => {
    $pinMainMenu = false
    showChatMenu = false
  }

  const restartChatSession = async () => {
    close()
    await restartProfile(chatId)
    $checkStateChange++ // signal chat page to start profile
  }

  const toggleHideSummarized = () => {
    close()
    setGlobalSettingValueByKey('hideSummarized', !$globalStorage.hideSummarized)
  }

  const clearUsage = () => {
    openModal(PromptConfirm, {
      title: 'Clear Chat Usage',
      message: 'Are you sure you want to clear your token usage stats for the current chat?',
      class: 'is-warning',
      confirmButtonClass: 'is-warning',
      confirmButton: 'Clear Usage',
      onConfirm: () => {
        const chat = getChat(chatId)
        chat.usage = {}
        saveChatStore()
      }
    })
  }

  const importProfileFromFile = async (e) => {
    const image = e.target.files[0]
    e.target.value = null
    const reader = new FileReader()
    reader.onload = async (e) => {
      const json = (e.target || {}).result as string
      try {
        const profile = JSON.parse(json) as ChatSettings
        profile.profileName = await newNameForProfile(profile.profileName || '')
        profile.profile = null as any
        await saveCustomProfile(profile)
        openModal(PromptConfirm, {
          title: 'Profile Restored',
          class: 'is-info',
          message:
            'Profile restored as:<br><strong>' +
            encodeHTMLEntities(profile.profileName) +
            '</strong><br><br>Start new chat with this profile?',
          asHtml: true,
          onConfirm: () => {
            startNewChatWithWarning(chatId, profile)
          },
          onCancel: () => {}
        })
      } catch (e) {
        errorNotice('Unable to import profile:', e)
      }
    }
    reader.onerror = (e) => {
      errorNotice('Unable to import profile:', new Error('Unknown error'))
    }
    reader.readAsText(image)
  }
</script>

<div
  class={['dropdown', style, { 'is-active': showChatMenu }]}
  {@attach fromAction(clickOutside, () => () => {
    showChatMenu = false
  })}
>
  <div class="dropdown-trigger">
    <button
      class="button is-ghost default-text"
      aria-haspopup="true"
      aria-controls="dropdown-menu3"
      onclick={(event) => {
        event.stopPropagation()
        event.preventDefault()
        showChatMenu = !showChatMenu
      }}
    >
      <span class="icon"><Fa icon={faEllipsis} /></span>
    </button>
  </div>
  <div class="dropdown-menu" id="dropdown-menu3" role="menu">
    <div class="dropdown-content">
      <button
        type="button"
        class={['dropdown-item', { 'is-disabled': !chatId }]}
        disabled={!chatId}
        onclick={() => {
          close()
          $showSetChatSettings = true
        }}
      >
        <span class="menu-icon"><Fa icon={faGear} /></span> Chat Profile Settings
      </button>
      <hr class="dropdown-divider" />
      <button
        type="button"
        class={['dropdown-item', { 'is-disabled': !$apiKeyStorage }]}
        disabled={!$apiKeyStorage}
        onclick={async () => {
          close()
          await startNewChatWithWarning(chatId)
        }}
      >
        <span class="menu-icon"><Fa icon={faSquarePlus} /></span> New Chat from Default
      </button>
      <button
        type="button"
        class={['dropdown-item', { 'is-disabled': !chatId }]}
        disabled={!chatId}
        onclick={async () => {
          close()
          await startNewChatFromChatId(chatId)
        }}
      >
        <span class="menu-icon"><Fa icon={faSquarePlusOutline} /></span> New Chat from Current
      </button>
      <button
        type="button"
        class={['dropdown-item', { 'is-disabled': !chatId }]}
        disabled={!chatId}
        onclick={() => {
          close()
          copyChat(chatId)
        }}
      >
        <span class="menu-icon"><Fa icon={faClone} /></span> Clone Chat
      </button>
      <hr class="dropdown-divider" />
      <button
        type="button"
        class={['dropdown-item', { 'is-disabled': !chatId }]}
        disabled={!chatId}
        onclick={restartChatSession}
      >
        <span class="menu-icon"><Fa icon={faRotateRight} /></span> Restart Chat Session
      </button>
      <button
        type="button"
        class={['dropdown-item', { 'is-disabled': !chatId }]}
        disabled={!chatId}
        onclick={() => {
          close()
          clearMessages(chatId)
        }}
      >
        <span class="menu-icon"><Fa icon={faEraser} /></span> Clear Chat Messages
      </button>
      <button
        type="button"
        class={['dropdown-item', { 'is-disabled': !chatId }]}
        disabled={!chatId}
        onclick={() => {
          close()
          clearUsage()
        }}
      >
        <span class="menu-icon"><Fa icon={faSquareMinus} /></span> Clear Chat Usage
      </button>
      <hr class="dropdown-divider" />
      <button
        type="button"
        class={['dropdown-item', { 'is-disabled': !chatId }]}
        disabled={!chatId}
        onclick={() => {
          close()
          exportChatAsJSON(chatId)
        }}
      >
        <span class="menu-icon"><Fa icon={faDownload} /></span> Backup Chat JSON
      </button>
      <button
        type="button"
        class={['dropdown-item', { 'is-disabled': !$apiKeyStorage }]}
        disabled={!$apiKeyStorage}
        onclick={() => {
          close()
          chatFileInput.click()
        }}
      >
        <span class="menu-icon"><Fa icon={faUpload} /></span> Restore Chat JSON
      </button>
      <button
        type="button"
        class={['dropdown-item', { 'is-disabled': !chatId }]}
        disabled={!chatId}
        onclick={() => {
          close()
          exportAsMarkdown(chatId)
        }}
      >
        <span class="menu-icon"><Fa icon={faFileExport} /></span> Export Chat Markdown
      </button>
      <hr class="dropdown-divider" />
      <button
        type="button"
        class={['dropdown-item', { 'is-disabled': !$apiKeyStorage }]}
        disabled={!$apiKeyStorage}
        onclick={() => {
          close()
          profileFileInput.click()
        }}
      >
        <span class="menu-icon"><Fa icon={faUpload} /></span> Restore Profile JSON
      </button>
      <hr class="dropdown-divider" />
      <button
        type="button"
        class={['dropdown-item', { 'is-disabled': !chatId }]}
        disabled={!chatId}
        onclick={() => {
          close()
          delChat()
        }}
      >
        <span class="menu-icon"><Fa icon={faTrash} /></span> Delete Chat
      </button>
      <button
        type="button"
        class={['dropdown-item', { 'is-disabled': $chatsStorage.length === 0 }]}
        disabled={$chatsStorage.length === 0}
        onclick={confirmClearChats}
      >
        <span class="menu-icon"><Fa icon={faTrashCan} /></span> Delete ALL Chats
      </button>
      <hr class="dropdown-divider" />
      <button type="button" class="dropdown-item" onclick={toggleHideSummarized}>
        {#if $globalStorage.hideSummarized}
          <span class="menu-icon"><Fa icon={faEye} /></span> Show Summarized Messages
        {:else}
          <span class="menu-icon"><Fa icon={faEyeSlash} /></span> Hide Summarized Messages
        {/if}
      </button>
      <hr class="dropdown-divider" />
      <a href="#/" class="dropdown-item" onclick={close}>
        <span class="menu-icon"><Fa icon={faKey} /></span> API &amp; Chat Settings
      </a>
    </div>
  </div>
</div>

<input
  style="display:none"
  type="file"
  accept=".json"
  onchange={(e) => importChatFromFile(e)}
  bind:this={chatFileInput}
/>
<input
  style="display:none"
  type="file"
  accept=".json"
  onchange={async (e) => await importProfileFromFile(e)}
  bind:this={profileFileInput}
/>

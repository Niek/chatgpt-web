<script lang="ts">
  import {
    applyProfile,
    getDefaultProfileKey,
    getProfile,
    getProfileSelect,
    newNameForProfile,
    setSystemPrompt
  } from './Profiles'
  import {
    getChatDefaults,
    getChatSettingList,
    getChatSettingObjectByKey,
    getExcludeFromProfile,
    hasChatSetting
  } from './Settings'
  import {
    saveChatStore,
    chatsStorage,
    globalStorage,
    saveCustomProfile,
    deleteCustomProfile,
    setGlobalSettingValueByKey,
    resetChatSettings,
    checkStateChange,
    addChat
  } from './Storage'
  import type { ChatSetting, SettingSelect, ChatSettings } from './Types'
  import { errorNotice, sizeTextElements } from './Util'
  import Fa from 'svelte-fa'
  import {
    faTrash,
    faClone,
    faEllipsis,
    faFloppyDisk,
    faThumbtack,
    faDownload,
    faUpload,
    faSquarePlus,
    faRotateLeft
  } from '@fortawesome/free-solid-svg-icons/index'
  import { exportProfileAsJSON } from './Export'
  import ChatSettingField from './ChatSettingField.svelte'
  import { replace } from 'svelte-spa-router'
  import { openModal } from './Modals'
  import PromptConfirm from './PromptConfirm.svelte'
  import { getChatModelOptions } from './Models'
  import { faClipboard } from '@fortawesome/free-regular-svg-icons'
  import { fromAction } from 'svelte/attachments'
  import { clickOutside } from 'svelte-use-click-outside'

  interface Props {
    chatId: number
  }

  let { chatId }: Props = $props()
  export const show = () => {
    showSettings()
  }

  let showSettingsModal = $state(0)
  let showProfileMenu: boolean = $state(false)
  let profileFileInput: HTMLInputElement
  let isDirty = $state(false)
  let isDefault = $state(false)

  const settingsList = getChatSettingList()
  const modelSetting = getChatSettingObjectByKey('model') as ChatSetting & SettingSelect
  const chatDefaults = $state(getChatDefaults())
  const excludeFromProfile = getExcludeFromProfile()

  const chatIndex = $derived($chatsStorage.findIndex((chat) => chat.id === chatId))
  const chat = $derived($chatsStorage[chatIndex])
  const chatSettings = $derived($chatsStorage[chatIndex]?.settings)
  let globalStore = $derived($globalStorage)

  let lastProfile: string
  let originalSettings: ChatSettings

  const closeSettings = () => {
    showProfileMenu = false
    applyToChat()
    $checkStateChange++
    showSettingsModal = 0
  }

  const clearSettings = () => {
    openModal(PromptConfirm, {
      title: 'Reset Changes',
      message: "Are you sure you want to reset all changes you've made to this profile?",
      class: 'is-warning',
      onConfirm: () => {
        resetChatSettings(chatId)
        refreshSettings()
      }
    })
  }

  const refreshSettings = () => {
    if (showSettingsModal) return showSettings()
  }

  const copySettingsAsUri = () => {
    const uri =
      '#/chat/new?' +
      Object.entries(chatSettings)
        .reduce((a, [k, v]) => {
          const t = typeof v
          if (hasChatSetting(k as any) && (t === 'boolean' || t === 'string' || t === 'number')) {
            a.push(encodeURIComponent(k) + '=' + encodeURIComponent(v as any))
          }
          return a
        }, [] as string[])
        .join('&')
    const profileUri =
      window.location.protocol + '//' + window.location.host + window.location.pathname + uri
    navigator.clipboard.writeText(profileUri)
    return profileUri
  }

  const cloneProfile = async () => {
    showProfileMenu = false
    const clone = JSON.parse(JSON.stringify(chat.settings))
    const name = chat.settings.profileName
    clone.profileName = await newNameForProfile(name || '')
    clone.profile = null
    try {
      await saveCustomProfile(clone)
      chat.settings.profile = clone.profile
      chat.settings.profileName = clone.profileName
      await applyProfile(chatId, clone.profile)
      refreshSettings()
    } catch (e) {
      errorNotice('Error cloning profile:', e)
    }
  }

  const promptDeleteProfile = () => {
    openModal(PromptConfirm, {
      title: 'Delete Profile',
      message: 'Are you sure you want to delete this profile?',
      class: 'is-warning',
      onConfirm: () => {
        deleteProfile()
      }
    })
  }

  const deleteProfile = async () => {
    showProfileMenu = false
    try {
      await deleteCustomProfile(chatId, chat.settings.profile)
      chat.settings.profile = globalStore.defaultProfile || ''
      saveChatStore()
      setGlobalSettingValueByKey('lastProfile', chat.settings.profile)
      await applyProfile(chatId, chat.settings.profile)
      refreshSettings()
    } catch (e) {
      console.error(e)
      errorNotice('Error deleting profile:', e)
    }
  }

  const pinDefaultProfile = () => {
    showProfileMenu = false
    setGlobalSettingValueByKey('defaultProfile', chat.settings.profile)
    refreshSettings()
  }

  const importProfileFromFile = async (e) => {
    const image = e.target.files[0]
    e.target.value = null
    const reader = new FileReader()
    reader.readAsText(image)
    reader.onload = async (e) => {
      const json = (e.target || {}).result as string
      try {
        const profile = JSON.parse(json)
        profile.profileName = await newNameForProfile(profile.profileName || '')
        profile.profile = null
        await saveCustomProfile(profile)
        refreshSettings()
      } catch (e) {
        errorNotice('Unable to import profile:', e)
      }
    }
  }

  const updateProfileSelectOptions = async () => {
    const profileSelect = getChatSettingObjectByKey('profile') as ChatSetting & SettingSelect
    profileSelect.options = await getProfileSelect()
    chatDefaults.profile = await getDefaultProfileKey()
    isDefault = chatDefaults.profile === chatSettings.profile
  }

  const showSettings = async () => {
    if (!showSettingsModal) originalSettings = structuredClone(chatSettings)
    const revision = ++showSettingsModal
    await setDirty()

    const [models] = await Promise.all([getChatModelOptions(), updateProfileSelectOptions()])
    if (revision !== showSettingsModal) return
    modelSetting.options = models
    showSettingsModal++

    const profileChanged = lastProfile !== chatSettings.profile
    lastProfile = chatSettings.profile

    setTimeout(() => sizeTextElements(profileChanged))
  }

  const saveProfile = async () => {
    showProfileMenu = false
    try {
      await saveCustomProfile(chat.settings)
      refreshSettings()
    } catch (e) {
      errorNotice('Error saving profile:', e)
    }
  }

  const startNewChat = async () => {
    const differentProfile = originalSettings.profile !== chatSettings.profile
    // start new
    const newChatId = await addChat(chatSettings)
    // restore original
    if (differentProfile) {
      chat.settings = originalSettings
      saveChatStore()
    }
    // go to new chat
    replace(`/chat/${newChatId}`)
  }

  const deepEqual = (x: any, y: any) => {
    const ok = Object.keys
    const tx = typeof x
    const ty = typeof y
    return x && y && tx === 'object' && tx === ty
      ? ok(x).every((key) => excludeFromProfile[key] || deepEqual(x[key], y[key]))
      : x === y ||
          ((x === undefined || x === null || x === false) &&
            (y === undefined || y === null || y === false))
  }

  const setDirty = async (setting?: ChatSetting) => {
    if (setting?.key === 'profile') return
    const profile = await getProfile(chatSettings.profile)
    chatSettings.isDirty = !deepEqual(profile, chatSettings)
    isDirty = chatSettings.isDirty
  }

  const applyToChat = () => {
    if (chatSettings.useSystemPrompt) {
      setSystemPrompt(chatId)
    }
  }
</script>

<div
  class={['modal chat-settings', { 'is-active': showSettingsModal }]}
  onmodal-esc={closeSettings}
>
  <button
    type="button"
    class="modal-background"
    aria-label="Close chat settings"
    onclick={closeSettings}
  ></button>
  <div class="modal-card wide">
    <header class="modal-card-head">
      <p class="modal-card-title">Chat Settings</p>
      <button class="delete" aria-label="close" type="button" onclick={closeSettings}></button>
    </header>
    <section class="modal-card-body">
      {#if showSettingsModal}
        {#key showSettingsModal}
          {#each settingsList as setting}
            <ChatSettingField
              {refreshSettings}
              onchange={setDirty}
              {chat}
              {chatDefaults}
              {chatSettings}
              {setting}
            />
          {/each}
        {/key}
      {/if}
    </section>

    <footer class="modal-card-foot">
      <div class="level is-mobile">
        <div class="level-left">
          <button
            class={['button', { 'is-disabled': !isDirty }]}
            type="button"
            title="Save changes to this profile."
            onclick={saveProfile}
          >
            Save
          </button>
          <button
            class={['button is-warning', { 'is-disabled': !isDirty }]}
            type="button"
            title="Throw away changes to this profile."
            onclick={clearSettings}
          >
            Reset
          </button>
          <button
            class="button"
            type="button"
            title="Start new chat with this profile."
            onclick={startNewChat}
          >
            New Chat <span class="is-hidden-mobile">&nbsp;from Current</span>
          </button>
        </div>
        <div class="level-right">
          <div
            class={['dropdown is-right is-up', { 'is-active': showProfileMenu }]}
            {@attach fromAction(clickOutside, () => () => {
              showProfileMenu = false
            })}
          >
            <div class="dropdown-trigger">
              <button
                class="button"
                type="button"
                aria-haspopup="true"
                aria-controls="dropdown-menu3"
                onclick={(event) => {
                  event.stopPropagation()
                  event.preventDefault()
                  showProfileMenu = !showProfileMenu
                }}
              >
                <span class="icon"><Fa icon={faEllipsis} /></span>
              </button>
            </div>
            <div class="dropdown-menu" id="dropdown-menu3" role="menu">
              <div class="dropdown-content">
                <button
                  type="button"
                  class={['dropdown-item', { 'is-disabled': !isDirty }]}
                  disabled={!isDirty}
                  onclick={saveProfile}
                >
                  <span class="menu-icon"><Fa icon={faFloppyDisk} /></span> Save Changes
                </button>
                <button
                  type="button"
                  class={['dropdown-item', { 'is-disabled': !isDirty }]}
                  disabled={!isDirty}
                  onclick={clearSettings}
                >
                  <span class="menu-icon"><Fa icon={faRotateLeft} /></span> Reset Changes
                </button>
                <button type="button" class="dropdown-item" onclick={cloneProfile}>
                  <span class="menu-icon"><Fa icon={faClone} /></span> Clone Profile
                </button>
                <hr class="dropdown-divider" />
                <button
                  type="button"
                  class={['dropdown-item', { 'is-disabled': isDefault }]}
                  disabled={isDefault}
                  onclick={pinDefaultProfile}
                >
                  <span class="menu-icon"><Fa icon={faThumbtack} /></span> Set as Default Profile
                </button>
                <button type="button" class="dropdown-item" onclick={startNewChat}>
                  <span class="menu-icon"><Fa icon={faSquarePlus} /></span> Start New Chat from
                  Current
                </button>
                <hr class="dropdown-divider" />
                <button
                  type="button"
                  class="dropdown-item"
                  onclick={() => {
                    showProfileMenu = false
                    exportProfileAsJSON(chatId)
                  }}
                >
                  <span class="menu-icon"><Fa icon={faDownload} /></span> Backup Profile JSON
                </button>
                <button
                  type="button"
                  class="dropdown-item"
                  onclick={() => {
                    showProfileMenu = false
                    profileFileInput.click()
                  }}
                >
                  <span class="menu-icon"><Fa icon={faUpload} /></span> Restore Profile JSON
                </button>
                <button
                  type="button"
                  class="dropdown-item"
                  onclick={() => {
                    showProfileMenu = false
                    copySettingsAsUri()
                  }}
                >
                  <span class="menu-icon"><Fa icon={faClipboard} /></span> Copy Profile URL to
                  Clipboard
                </button>
                <hr class="dropdown-divider" />
                <button type="button" class="dropdown-item" onclick={promptDeleteProfile}>
                  <span class="menu-icon"><Fa icon={faTrash} /></span> Delete Profile
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  </div>
</div>

<input
  style="display:none"
  type="file"
  accept=".json"
  onchange={async (e) => await importProfileFromFile(e)}
  bind:this={profileFileInput}
/>

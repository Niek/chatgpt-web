<script lang="ts">
  import { cleanSettingValue, setChatSettingValue } from './Storage'
  import type { Chat, ChatSetting, ChatSettings, FieldControl, SettingPrompt } from './Types'
  import { autoGrowInputOnEvent, errorNotice, valueOf } from './Util'
  import Fa from 'svelte-fa'
  import { openModal } from './Modals'
  import PromptConfirm from './PromptConfirm.svelte'

  interface Props {
    setting: ChatSetting
    chatSettings: ChatSettings
    chat: Chat
    chatDefaults: Record<string, any>
    refreshSettings: () => void
    onchange: (setting: ChatSetting) => void
  }

  let { setting, chatSettings, chat, chatDefaults, refreshSettings, onchange }: Props = $props()
  const chatId = $derived(chat.id)
  const show = $derived(typeof setting.hide !== 'function' || !setting.hide(chatId, setting))
  const disabledReason = $derived(
    setting.type === 'boolean' ? setting.disabledReason?.(chatSettings) : undefined
  )
  const header = $derived(valueOf(chatId, setting.header))
  const headerClass = $derived(valueOf(chatId, setting.headerClass))
  const placeholder = $derived(valueOf(chatId, setting.placeholder))
  const fieldControls = $derived(
    (setting.fieldControls || ([] as FieldControl[])).map((fc) =>
      fc.getAction(chatId, setting, chatSettings[setting.key])
    )
  )

  const settingChecks: Record<string, SettingPrompt[]> = {
    profile: [
      {
        title: 'Unsaved Profile Changes',
        message: 'Unsaved changes to the current profile will be lost.\n Continue?',
        checkPrompt: (setting, newVal, oldVal) => {
          return !!chatSettings.isDirty && newVal !== oldVal
        },
        passed: false
      }
    ]
  }

  const resetSettingCheck = (key: keyof ChatSettings) => {
    const checks = settingChecks[key]
    checks?.forEach((c) => {
      c.passed = false
    })
  }

  const queueSettingValueChange = (event: Event, setting: ChatSetting) => {
    if (event.target === null) return
    const val = chatSettings[setting.key]
    const el = event.target as HTMLInputElement
    const doSet = () => {
      try {
        if (setting.beforeChange?.(chatId, setting, el.checked || el.value)) refreshSettings()
      } catch (e) {
        errorNotice('Unable to change:', e)
      }
      switch (setting.type) {
        case 'boolean':
          setChatSettingValue(chatId, setting, el.checked)
          refreshSettings()
          break
        default:
          setChatSettingValue(chatId, setting, el.value)
      }
      const newVal = cleanSettingValue(setting.type, el.checked || el.value)
      if (val === newVal) return
      try {
        if (
          typeof setting.afterChange === 'function' &&
          setting.afterChange(chatId, setting, chatSettings[setting.key])
        ) {
          refreshSettings()
        }
      } catch (e) {
        setChatSettingValue(chatId, setting, val)
        errorNotice('Unable to change:', e)
      }
      onchange(setting)
    }
    const checks = settingChecks[setting.key] || []
    const newVal = cleanSettingValue(setting.type, el.checked || el.value)
    for (let i = 0, l = checks.length; i < l; i++) {
      const c = checks[i]
      if (c.passed) continue
      if (c.checkPrompt(setting, newVal, val)) {
        openModal(PromptConfirm, {
          title: c.title,
          message: c.message,
          class: c.class || 'is-warning',
          onConfirm: () => {
            c.passed = true
            if (c.onYes && c.onYes(setting, newVal, val)) {
              resetSettingCheck(setting.key)
            } else {
              queueSettingValueChange(event, setting)
            }
          },
          onCancel: () => {
            // roll-back
            if (!c.onNo || !c.onNo(setting, newVal, val)) {
              resetSettingCheck(setting.key)
              setChatSettingValue(chatId, setting, val)
              // refresh setting modal, if open
              c.onNo?.(setting, newVal, val)
              refreshSettings()
            } else {
              queueSettingValueChange(event, setting)
            }
          }
        })
      } else {
        c.passed = true
      }
    }
    // passed all?
    if (checks.find((c) => !c.passed)) return
    resetSettingCheck(setting.key)
    doSet()
  }
</script>

{#if show}
  {#if header}
    <p class="notification {headerClass}">
      {@html header}
    </p>
  {/if}
  <div class="field is-horizontal">
    {#if setting.type === 'boolean'}
      <div class="field is-normal">
        <label class="label" for="settings-{setting.key}" title={setting.title}>
          <input
            type="checkbox"
            title={setting.title}
            class="checkbox"
            id="settings-{setting.key}"
            disabled={!!disabledReason}
            checked={!disabledReason && !!chatSettings[setting.key]}
            onclick={(e) => queueSettingValueChange(e, setting)}
          />
          {setting.name}
        </label>
        {#if disabledReason}
          <p class="help">{disabledReason}</p>
        {/if}
      </div>
    {:else if setting.type === 'textarea'}
      <div class="field is-normal" style="width:100%">
        <label class="label" for="settings-{setting.key}" title={setting.title}>
          {setting.name}
        </label>
        <textarea
          class="input is-info is-focused chat-input auto-size"
          placeholder={placeholder || ''}
          rows="1"
          oninput={(e) => autoGrowInputOnEvent(e)}
          onchange={(e) => {
            queueSettingValueChange(e, setting)
            autoGrowInputOnEvent(e)
          }}
          >{chatSettings[setting.key]}</textarea>
      </div>
    {:else}
      <div class="field-label is-normal">
        <label class="label" for="settings-{setting.key}" title={setting.title}>
          {setting.name}
        </label>
      </div>
    {/if}
    <div class="field-body">
      <div class={['field', { 'has-addons': fieldControls.length }]}>
        {#if setting.type === 'number'}
          <input
            class="input"
            inputmode="decimal"
            type={setting.type}
            title={setting.title}
            id="settings-{setting.key}"
            value={chatSettings[setting.key]}
            min={setting.min}
            max={setting.max}
            step={setting.step}
            placeholder={String(placeholder || chatDefaults[setting.key])}
            onchange={(e) => queueSettingValueChange(e, setting)}
          />
        {:else if setting.type === 'select' || setting.type === 'select-number'}
          <div class={['select', { control: fieldControls.length }]}>
            <select
              id="settings-{setting.key}"
              title={setting.title}
              onchange={(e) => queueSettingValueChange(e, setting)}
            >
              {#each setting.options as option}
                <option
                  class={{ 'is-default': option.value === chatDefaults[setting.key] }}
                  value={option.value}
                  selected={option.value === chatSettings[setting.key]}
                  disabled={option.disabled}
                >
                  {option.text}
                </option>
              {/each}
            </select>
          </div>
          {#each fieldControls as cont}
            <div class="control">
              <button
                title={cont.text}
                onclick={() => {
                  cont.action?.(chatId, setting, chatSettings[setting.key])
                  refreshSettings()
                }}
                class="button {cont.class || ''}"
              >
                {#if cont.text}
                  <span class="text">
                    <Fa icon={cont.icon} />
                  </span>
                {/if}
                {#if cont.icon}
                  <span class="icon">
                    <Fa icon={cont.icon} />
                  </span>
                {/if}
              </button>
            </div>
          {/each}
        {:else if setting.type === 'text'}
          <div class="field">
            <input
              type="text"
              title={setting.title}
              class="input"
              value={chatSettings[setting.key]}
              placeholder={String(placeholder || chatDefaults[setting.key])}
              onchange={(e) => {
                queueSettingValueChange(e, setting)
              }}
            />
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}

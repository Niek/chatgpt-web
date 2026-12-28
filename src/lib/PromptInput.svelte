<script lang="ts">
  import Fa from 'svelte-fa'
  import { closeModal } from './Modals'
  import { faExclamation } from '@fortawesome/free-solid-svg-icons/index'
  import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'
  import { onMount } from 'svelte'

  interface Props {
    title: string
    label: string
    value: string
    onSubmit: (value: string) => boolean | void
    onClose?: () => boolean | void
    saveButton?: string
    saveButtonClass?: string
    closeButton?: string
    closeButtonClass?: string
    placeholder?: string
    error?: string
    icon?: IconDefinition | null
    class?: string
  }

  let {
    title,
    label,
    value,
    onSubmit,
    onClose = () => {},
    saveButton = 'Save',
    saveButtonClass = 'is-info',
    closeButton = 'Cancel',
    closeButtonClass = '',
    placeholder = '',
    error = '',
    icon = null,
    class: classes = ''
  }: Props = $props()

  const id = $props.id()

  onMount(() => {
    const input = document.getElementById(id)
    input?.focus()
  })

  const doClose = () => {
    if (!onClose || !onClose()) closeModal()
  }

  const doSubmit = (value) => {
    onSubmit(value)
    closeModal()
  }
</script>

<div class="modal is-active" onmodal-esc={doClose}>
  <button
    type="button"
    class="modal-background"
    aria-label="Close input prompt"
    onclick={doClose}
  ></button>
  <div class="modal-content nomax">
    <form
      action="#"
      onsubmit={(event) => {
        event.preventDefault()
        doSubmit(value)
      }}
    >
      <article class="message {classes}">
        <div class="message-header">
          <p>{title}</p>
          <button class="delete" aria-label="close" type="button" onclick={doClose}></button>
        </div>
        <div class="message-body">
          <div class="field">
            <label class="label" for={id}>{label}</label>
            <div class={['control', { 'has-icons-left': icon, 'has-icons-right': error }]}>
              <input
                {id}
                name="text-input"
                class={['input', { 'is-danger': error }]}
                type="text"
                {placeholder}
                bind:value
              />
              {#if icon}
                <span class="icon is-small is-left">
                  <Fa {icon} />
                </span>
              {/if}
              {#if error}
                <span class="icon is-small is-right">
                  <Fa icon={faExclamation} />
                  <i class="fas fa-exclamation-triangle"></i>
                </span>
              {/if}
            </div>
            {#if error}
              <p class="help is-danger">{error}</p>
            {/if}
          </div>
        </div>
        <div class="message-footer">
          <div class="level is-mobile">
            <div class="level-right"></div>
            <div class="level-right">
              <div class="level-item">
                <input type="submit" class="button {saveButtonClass}" value={saveButton} />
              </div>
              <div class="level-item">
                <button class="button {closeButtonClass}" type="button" onclick={doClose}>
                  {closeButton}
                </button>
              </div>
            </div>
          </div>
        </div>
      </article>
    </form>
  </div>
</div>

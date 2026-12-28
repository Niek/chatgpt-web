<script lang="ts">
  import { closeModal } from './Modals'

  interface Props {
    title: string
    message: string
    asHtml?: boolean
    onConfirm: () => boolean | void
    onCancel?: (() => boolean | void) | null
    confirmButton?: string
    confirmButtonClass?: string
    cancelButton?: string
    cancelButtonClass?: string
    class?: string
  }

  let {
    title,
    message,
    asHtml = false,
    onConfirm,
    onCancel = null,
    confirmButton = 'Yes',
    confirmButtonClass = 'is-info',
    cancelButton = 'No',
    cancelButtonClass = '',
    class: classes = ''
  }: Props = $props()

  const doCancel = () => {
    closeModal()
    onCancel?.()
  }

  const doConfirm = () => {
    closeModal()
    onConfirm()
  }
</script>

<div class="modal is-active" onmodal-esc={doCancel}>
  <button
    type="button"
    class="modal-background"
    aria-label="Close confirmation"
    onclick={doCancel}
  ></button>
  <div class="modal-content nomax">
    <article class="message {classes}">
      <div class="message-header">
        <p>{title}</p>
        <button class="delete" aria-label="close" type="button" onclick={doCancel}></button>
      </div>
      <div class="message-body">
        {#if asHtml}{@html message}{:else}{message}{/if}
      </div>
      <div class="message-footer">
        <div class="level is-mobile">
          <div class="level-right"></div>
          <div class="level-right">
            <div class="level-item">
              <button class="button {confirmButtonClass}" type="button" onclick={doConfirm}>
                {confirmButton}
              </button>
            </div>
            <div class="level-item">
              <button class="button {cancelButtonClass}" type="button" onclick={doCancel}>
                {cancelButton}
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  </div>
</div>

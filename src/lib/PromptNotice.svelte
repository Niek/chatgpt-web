<script lang="ts">
  import { closeModal } from './Modals'

  interface Props {
    title: string
    message: string
    asHtml?: boolean
    onConfirm?: (() => boolean | void) | null
    confirmButton?: string
    confirmButtonClass?: string
    class?: string
  }

  let {
    title,
    message,
    asHtml = false,
    onConfirm = null,
    confirmButton = 'Close',
    confirmButtonClass = 'is-info',
    class: classes = ''
  }: Props = $props()

  const doConfirm = () => {
    if (!onConfirm || !onConfirm()) closeModal()
  }
</script>

<div class="modal is-active" onmodal-esc={doConfirm}>
  <button
    type="button"
    class="modal-background"
    aria-label="Close notice"
    onclick={doConfirm}
  ></button>
  <div class="modal-content nomax">
    <article class="message {classes}">
      <div class="message-header">
        <p>{title}</p>
        <button class="delete" aria-label="close" type="button" onclick={doConfirm}></button>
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
          </div>
        </div>
      </div>
    </article>
  </div>
</div>

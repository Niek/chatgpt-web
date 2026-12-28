<script lang="ts">
  import Fa from 'svelte-fa'
  import { faGithub } from '@fortawesome/free-brands-svg-icons/index'

  interface Props {
    class?: string
    pin?: boolean
    strongMask?: boolean
    children?: import('svelte').Snippet
  }

  let { class: classes = '', pin = false, strongMask = false, children }: Props = $props()
</script>

<div class={['lower-mask section-footer-mask', { 'pin-footer': pin }]}></div>
<div class={['lower-mask2', { 'strong-mask': strongMask }]}></div>
<div class={['section-footer', classes, { 'pin-footer': pin }]}>
  {@render children?.()}
  <div class="content has-text-centered credit-footer">
    <p>
      <strong>ChatGPT-web</strong>
      <span class="author">
        by
        <a target="_blank" href="https://niekvandermaas.nl/">Niek van der Maas</a>
      </span>
      <a target="_blank" class="ml-4" href="https://github.com/Niek/chatgpt-web">
        <span style="position:absolute" class="icon default-text">
          <Fa size="2x" icon={faGithub} />
        </span>
      </a>
      <span style="display:inline-block;width:30px;height:20px;"></span>
    </p>
  </div>
</div>

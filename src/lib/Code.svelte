<script lang="ts">
  let { lang, text }: { lang?: string; text: string } = $props()
  const highlighter = import('./HighlightedCode.svelte')
</script>

{#await highlighter}
  <pre><code>{text}</code></pre>
{:then { default: HighlightedCode }}
  <HighlightedCode {lang} {text} />
{:catch}
  <pre><code>{text}</code></pre>
{/await}

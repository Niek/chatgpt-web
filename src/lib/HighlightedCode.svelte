<script lang="ts">
  import Highlight from 'svelte-highlight/Highlight.svelte'
  import flourite from 'flourite'

  // Import both dark and light styles
  import { github, githubDark } from 'svelte-highlight/styles/index'

  // Style depends on system theme
  const style = window.matchMedia('(prefers-color-scheme: dark)').matches ? githubDark : github

  // Copy function for the code block
  import copy from 'copy-to-clipboard'

  // Import all supported languages
  import {
    javascript,
    python,
    typescript,
    ruby,
    go,
    java,
    sql,
    shell,
    php,
    plaintext,
    yaml,
    type LanguageType
  } from 'svelte-highlight/languages/index'

  interface Props {
    lang: string | undefined
    text: string
  }

  let { lang, text }: Props = $props()

  const languages: Record<string, LanguageType<string>> = {
    js: javascript,
    javascript,
    py: python,
    python,
    ts: typescript,
    typescript,
    rb: ruby,
    ruby,
    go,
    golang: go,
    java,
    sql,
    sh: shell,
    shell,
    bash: shell,
    console: shell,
    shellscript: shell,
    zsh: shell,
    php,
    yaml,
    yml: yaml
  }
  const name = $derived(lang || flourite(text, { shiki: true }).language)
  const language = $derived(Object.hasOwn(languages, name) ? languages[name] : plaintext)

  // For copying code - reference: https://vyacheslavbasharov.com/blog/adding-click-to-copy-code-markdown-blog
  const copyFunction = (event) => {
    // Get the button the user clicked on
    const clickedElement = event.target as HTMLButtonElement

    // Get the next element
    const nextElement = clickedElement.nextElementSibling as HTMLElement

    // Modify the appearance of the button
    const originalButtonContent = clickedElement.innerHTML
    clickedElement.classList.add('is-success')
    clickedElement.innerHTML = 'Copied!'

    // Retrieve the code in the code block
    const codeBlock = (nextElement.querySelector('pre > code') as HTMLPreElement).innerText
    copy(codeBlock)

    // Restored the button after copying the text in 1 second.
    setTimeout(() => {
      clickedElement.innerHTML = originalButtonContent
      clickedElement.classList.remove('is-success')
      clickedElement.blur()
    }, 1000)
  }
</script>

<svelte:head>
  {@html style}
</svelte:head>

<div class="code-block is-relative">
  <button class="button is-light is-outlined is-small p-2" onclick={copyFunction}>Copy</button>
  <Highlight code={text} {language} />
</div>

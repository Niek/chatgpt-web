<script lang="ts">
  import { tick } from 'svelte'
  import { filter } from 'fuzzy'
  import DOMPurify from 'dompurify'
  import { isComposing } from './ChatInput'
  let prompts = $state.raw<{ act: string; prompt: string }[]>([])
  let failed = $state(false)

  async function showPrompts() {
    open = true
    selected = 0
    if (prompts.length) return
    try {
      prompts = (await import('../awesome-chatgpt-prompts/prompts.csv')).default
      failed = false
    } catch {
      failed = true
    }
  }

  let { input }: { input: HTMLTextAreaElement } = $props()
  let query = $state('')
  let open = $state(false)
  let selected = $state(0)
  const results = $derived(
    open
      ? filter(query, prompts, {
          extract: (item) => item.act,
          pre: '<mark>',
          post: '</mark>'
        })
      : []
  )

  function choose(index: number) {
    input.value = results[index].original.prompt
    input.style.height = 'auto'
    input.style.height = input.scrollHeight + 'px'
    query = ''
    input.focus()
  }

  async function navigate(event: KeyboardEvent) {
    if (isComposing(event)) return
    if (event.key === 'Escape') {
      open = false
    } else if (event.key === 'Enter' && results[selected]) {
      event.preventDefault()
      choose(selected)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        open = true
        selected = 0
      } else if (results.length) {
        const step = event.key === 'ArrowDown' ? 1 : -1
        selected = (selected + step + results.length) % results.length
      }
      await tick()
      document.getElementById('prompt-' + selected)?.scrollIntoView({ block: 'nearest' })
    }
  }
</script>

{#if input}
  <div class="columns is-centered">
    <div class="column is-half">
      <div class="dropdown is-block">
        <input
          type="search"
          class="button default-text is-fullwidth"
          aria-label="Select a pre-made prompt"
          placeholder="Select a pre-made prompt 👇"
          role="combobox"
          aria-controls="prompt-list"
          aria-expanded={!!results.length}
          aria-autocomplete="list"
          aria-activedescendant={results.length ? 'prompt-' + selected : undefined}
          bind:value={query}
          onfocus={showPrompts}
          onblur={() => (open = false)}
          oninput={() => {
            open = true
            selected = 0
          }}
          onkeydown={navigate}
        />
        {#if failed && open}
          <p class="help is-danger">Could not load prompts. Focus the field to retry.</p>
        {/if}
        <div class="dropdown-content" id="prompt-list" role="listbox" hidden={!results.length}>
          {#each results as result, i}
            <button
              type="button"
              class={['dropdown-item', { 'is-active': selected === i }]}
              role="option"
              aria-selected={selected === i}
              id={'prompt-' + i}
              tabindex="-1"
              title={result.original.prompt}
              onmousedown={(e) => e.preventDefault()}
              onclick={() => choose(i)}
            >
              {@html DOMPurify.sanitize(result.string, { ALLOWED_TAGS: ['mark'] })}
            </button>
          {/each}
        </div>
      </div>
    </div>
  </div>
  <div class="columns is-centered">
    <div class="column is-half has-text-centered">or type below:</div>
  </div>
{/if}

<style>
  input::placeholder {
    color: inherit;
  }
  #prompt-list {
    position: absolute;
    margin-top: var(--bulma-dropdown-content-offset);
    width: 100%;
    z-index: 3;
    max-height: 60vh;
    overflow: auto;
  }
  .dropdown-item {
    white-space: normal;
  }
  #prompt-list :global(mark) {
    color: inherit;
    background-color: rgba(114, 137, 255, 0.3);
  }
  @media (max-width: 768px) {
    #prompt-list {
      max-height: 48vh;
    }
  }
</style>

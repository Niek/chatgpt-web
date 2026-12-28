<script lang="ts">
  import {
    apiKeyStorage,
    lastChatId,
    getApiBase,
    getApiKey,
    getChat,
    getProviderId,
    setProviderConfig,
    started,
    checkStateChange
  } from './Storage'
  import Footer from './Footer.svelte'
  import { replace } from 'svelte-spa-router'
  import { onMount } from 'svelte'
  import { hasActiveModels } from './Models'
  import {
    getProvider,
    isProviderId,
    providers,
    type ProviderId
  } from './providers/openai/providers'
  import { resetSupportedModels, testProviderConnection } from './providers/openai/util'

  let providerId: ProviderId = $state(getProviderId())
  let apiKey = $state(getApiKey())
  let customApiBase = $state(getProviderId() === 'custom' ? getApiBase() : '')
  let hasModels = $derived(!!$apiKeyStorage)
  let apiError = $state('')
  let apiSuccess = $state('')
  let testing = $state(false)

  let provider = $derived(getProvider(providerId))
  let apiBase = $derived(providerId === 'custom' ? customApiBase : provider.apiBase)

  // Container defaults only prefill the form. Never redirect a saved key to another provider.
  async function loadDefaults() {
    testing = true
    try {
      const response = await fetch('./config.json', {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000)
      })
      if (!response.ok) throw new Error()
      const { apiBase = '', provider = apiBase ? 'custom' : providerId } = await response.json()
      if (!isProviderId(provider) || typeof apiBase !== 'string') throw new Error()
      if (apiBase) {
        const url = new URL(apiBase)
        if (
          provider !== 'custom' ||
          !['https:', 'http:'].includes(url.protocol) ||
          url.username ||
          url.password
        )
          throw new Error()
      }
      providerId = provider
      if (provider === 'custom') customApiBase = apiBase
    } catch {
      apiError = 'Could not load config.json. Choose a provider below.'
    } finally {
      testing = false
    }
  }

  onMount(() => {
    if (import.meta.env.MODE === 'docker' && !getApiKey()) void loadDefaults()
    if (!$started) {
      $started = true
      if (hasActiveModels() && getChat($lastChatId)) {
        const chatId = $lastChatId
        $lastChatId = 0
        replace(`/chat/${chatId}`)
      }
    }
    $lastChatId = 0
  })

  const selectProvider = (event: Event) => {
    providerId = (event.target as HTMLSelectElement).value as ProviderId
    apiError = ''
    apiSuccess = ''
  }

  const saveProvider = async () => {
    const candidateProviderId = providerId
    const candidateProvider = getProvider(candidateProviderId)
    const candidateKey = apiKey.trim()
    const candidateBase = apiBase.trim()
    apiError = ''
    apiSuccess = ''

    if (!candidateKey) {
      apiError = 'Enter an API key.'
      return
    }
    if (!candidateBase) {
      apiError = 'Enter an API base URL.'
      return
    }

    testing = true
    try {
      const modelCount = await testProviderConnection({
        provider: candidateProviderId,
        apiBase: candidateBase,
        apiKey: candidateKey
      })
      setProviderConfig(candidateProviderId, candidateBase, candidateKey)
      resetSupportedModels()
      $checkStateChange++
      apiSuccess = `Connected to ${candidateProvider.name} (${modelCount} model${modelCount === 1 ? '' : 's'} available).`
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      apiError = `Could not connect to ${candidateProvider.name}: ${message}`
    } finally {
      testing = false
    }
  }
</script>

<section class="section">
  <article class="message">
    <div class="message-body">
      <p class="mb-4">
        <strong>
          <a href="https://github.com/Niek/chatgpt-web" target="_blank" rel="noreferrer">
            ChatGPT-web
          </a>
        </strong>
        is a simple one-page interface for OpenAI-compatible chat APIs. Choose a provider and enter
        its API key below. Chats are stored in your browser's local storage, while prompts are sent
        directly to the selected provider.
      </p>
    </div>
  </article>

  <article
    class={[
      'message',
      {
        'is-danger': !!apiError,
        'is-warning': !hasModels && !apiError,
        'is-info': hasModels && !apiError
      }
    ]}
  >
    <div class="message-body">
      <form
        onsubmit={(event) => {
          event.preventDefault()
          saveProvider()
        }}
      >
        <div class="field">
          <label class="label" for="api-provider">Provider</label>
          <div class="control select is-fullwidth">
            <select
              id="api-provider"
              aria-label="API provider"
              value={providerId}
              disabled={testing}
              onchange={selectProvider}
            >
              {#each providers as option}
                <option value={option.id}>{option.name}</option>
              {/each}
            </select>
          </div>
        </div>

        <div class="field">
          <label class="label" for="api-key">API key</label>
          <div class="control">
            <input
              id="api-key"
              aria-label="API key"
              type="password"
              autocomplete="off"
              disabled={testing}
              class={['input', { 'is-danger': !!apiError }]}
              bind:value={apiKey}
              placeholder="Enter your API key"
            />
          </div>
        </div>

        {#if providerId === 'custom'}
          <div class="field">
            <label class="label" for="api-base">API base URL</label>
            <div class="control">
              <input
                id="api-base"
                aria-label="API base URL"
                type="url"
                disabled={testing}
                class={['input', { 'is-danger': !!apiError }]}
                bind:value={customApiBase}
                placeholder="https://example.com"
              />
            </div>
          </div>
        {/if}

        <div class="field">
          <div class="control">
            <button
              class={['button is-info', { 'is-loading': testing }]}
              type="submit"
              disabled={testing}
            >
              Test &amp; save
            </button>
          </div>
        </div>
      </form>

      <p class="help">
        Using
        <a href={provider.documentationUrl} target="_blank" rel="noreferrer">
          {provider.name}'s API
        </a>
        at <code>{apiBase}</code>. The key is stored only in this browser.
      </p>
      {#if provider.apiKeyUrl}
        <p class="help">
          Need a key?
          <a href={provider.apiKeyUrl} target="_blank" rel="noreferrer">
            Create one with {provider.name}
          </a>.
        </p>
      {/if}
      {#if provider.compatibilityNotice}
        <p class="help is-warning">{provider.compatibilityNotice}</p>
      {/if}
      {#if apiError}
        <p class="help is-danger" role="alert">{apiError}</p>
      {/if}
      {#if apiSuccess}
        <p class="help is-success" role="status">{apiSuccess}</p>
      {/if}
    </div>
  </article>

  {#if $apiKeyStorage}
    <article class="message is-info">
      <div class="message-body">
        Select an existing chat on the sidebar, or
        <a href="#/chat/new">create a new chat</a>
      </div>
    </article>
  {/if}
</section>
<Footer pin={true} />

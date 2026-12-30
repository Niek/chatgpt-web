<script lang="ts">
  import {
    hasApiAccess,
    globalStorage,
    setGlobalSettingValueByKey,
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
    apiKeyForProvider,
    getProvider,
    normalizeApiBase,
    providerRequiresApiKey,
    providers,
    type ProviderId
  } from './providers/openai/providers'
  import { resetSupportedModels, testProviderConnection } from './providers/openai/util'
  import { dockerConfig } from './DockerConfig'

  let providerId: ProviderId = $state(getProviderId())
  let keySource = $state({
    provider: getProviderId(),
    apiBase: getApiBase(),
    apiKey: getApiKey()
  })
  let customApiBase = $state(getProviderId() === 'custom' ? getApiBase() : '')
  let hasModels = $derived($hasApiAccess)
  let apiError = $state('')
  let apiSuccess = $state('')
  let testing = $state(false)

  let provider = $derived(getProvider(providerId))
  let apiBase = $derived(providerId === 'custom' ? customApiBase : provider.apiBase)
  let apiKey = $derived(apiKeyForProvider(keySource, providerId, apiBase))

  onMount(() => {
    if (!dockerConfig) {
      apiError = 'Could not load config.json. Choose a provider below.'
    } else if (!$hasApiAccess) {
      // Only prefill supplied fields. Never redirect a saved provider elsewhere.
      providerId = dockerConfig.provider ?? providerId
      customApiBase = dockerConfig.apiBase ?? customApiBase
    }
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

    if (!candidateKey && providerRequiresApiKey(candidateProviderId)) {
      apiError = 'Enter an API key.'
      return
    }
    if (!candidateBase) {
      apiError = 'Enter an API base URL.'
      return
    }

    testing = true
    try {
      const connection = {
        provider: candidateProviderId,
        apiBase: candidateBase,
        apiKey: candidateKey
      }
      const modelCount = await testProviderConnection(connection)
      setProviderConfig(candidateProviderId, candidateBase, candidateKey)
      keySource = connection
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
                oninput={() => {
                  apiError = ''
                  apiSuccess = ''
                }}
                placeholder="https://example.com"
              />
            </div>
          </div>
        {/if}

        <div class="field">
          <label class="label" for="api-key">API key</label>
          <div class="control">
            <input
              id="api-key"
              aria-label="API key"
              type="password"
              autocomplete="off"
              disabled={testing || !normalizeApiBase(apiBase)}
              class={['input', { 'is-danger': !!apiError }]}
              value={apiKey}
              oninput={(event) => {
                keySource = { provider: providerId, apiBase, apiKey: event.currentTarget.value }
              }}
              placeholder={
                providerRequiresApiKey(providerId)
                  ? 'Enter your API key'
                  : 'Optional for keyless servers'
              }
            />
          </div>
        </div>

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

  <article class="message">
    <div class="message-body">
      <h2 class="title is-5">Chat preferences</h2>
      <div class="field">
        <label class="checkbox">
          <input
            type="checkbox"
            checked={!!$globalStorage.ctrlEnterToSend}
            onchange={(e) => setGlobalSettingValueByKey('ctrlEnterToSend', e.currentTarget.checked)}
          />
          Use Enter for a new line and Ctrl+Enter (⌘+Enter on Mac) to send
        </label>
      </div>
      <div class="field">
        <label class="label" for="auto-title">Generate chat titles automatically</label>
        <div class="control select">
          <select
            id="auto-title"
            value={$globalStorage.autoTitleAfter || 0}
            onchange={(e) => setGlobalSettingValueByKey('autoTitleAfter', e.currentTarget.value)}
            aria-describedby="auto-title-help"
          >
            <option value={0}>Off</option>
            <option value={1}>After the first prompt</option>
            {#each [2, 3, 4, 5] as count}
              <option value={count}>After {count} prompts</option>
            {/each}
          </select>
        </div>
        <p class="help" id="auto-title-help">
          Each title uses one extra request to your provider and may cost money. Chats you name
          yourself keep their titles.
        </p>
      </div>
    </div>
  </article>

  {#if hasModels}
    <article class="message is-info">
      <div class="message-body">
        Select an existing chat on the sidebar, or
        <a href="#/chat/new">create a new chat</a>
      </div>
    </article>
  {/if}
</section>
<Footer pin={true} />

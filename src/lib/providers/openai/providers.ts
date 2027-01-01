export type ProviderId =
  | 'openai'
  | 'anthropic'
  | 'xai'
  | 'gemini'
  | 'mistral'
  | 'apipie'
  | 'openrouter'
  | 'orcarouter'
  | 'martllm'
  | 'infron'
  | 'atlascloud'
  | 'voight'
  | 'bf16'
  | 'gutsverse'
  | 'wafer'
  | 'quicksilverpro'
  | 'atmorouter'
  | 'custom'

export type ProviderConnection = {
  provider: ProviderId
  apiBase: string
  apiKey: string
}

export type ImageProvider = {
  endpoint: string
  suggestedModel?: string
  responseFormat?: 'b64_json'
}

export type Provider = {
  id: ProviderId
  name: string
  apiBase: string
  endpoints: {
    completions: string
    models: string
    embeddings: string
    // For providers with a public model list: rejects an invalid API key.
    key?: string
  }
  image?: ImageProvider
  documentationUrl: string
  apiKeyUrl?: string
  compatibilityNotice?: string
  headers?: Record<string, string>
  apiKeyHeader?: string
}

const openAiEndpoints = {
  completions: '/v1/chat/completions',
  models: '/v1/models',
  embeddings: '/v1/embeddings'
}

export const providers: Provider[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    apiBase: 'https://api.openai.com',
    endpoints: openAiEndpoints,
    image: {
      endpoint: '/v1/images/generations',
      suggestedModel: 'gpt-image-2'
    },
    documentationUrl: 'https://platform.openai.com/docs/api-reference',
    apiKeyUrl: 'https://platform.openai.com/api-keys'
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    apiBase: 'https://api.anthropic.com',
    endpoints: openAiEndpoints,
    documentationUrl: 'https://platform.claude.com/docs/en/cli-sdks-libraries/libraries/openai-sdk',
    apiKeyUrl: 'https://console.anthropic.com/settings/keys',
    compatibilityNotice:
      'Anthropic supports the OpenAI SDK primarily for testing and comparison. Some OpenAI fields are ignored or translated.',
    apiKeyHeader: 'x-api-key',
    headers: {
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    }
  },
  {
    id: 'xai',
    name: 'xAI',
    apiBase: 'https://api.x.ai',
    endpoints: openAiEndpoints,
    image: {
      endpoint: '/v1/images/generations',
      suggestedModel: 'grok-imagine-image-quality',
      responseFormat: 'b64_json'
    },
    documentationUrl: 'https://docs.x.ai/docs/api-reference',
    apiKeyUrl: 'https://console.x.ai/'
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    apiBase: 'https://generativelanguage.googleapis.com/v1beta/openai',
    endpoints: {
      completions: '/chat/completions',
      models: '/models',
      embeddings: '/embeddings'
    },
    image: {
      endpoint: '/images/generations',
      suggestedModel: 'gemini-2.5-flash-image',
      responseFormat: 'b64_json'
    },
    documentationUrl: 'https://ai.google.dev/gemini-api/docs/openai',
    apiKeyUrl: 'https://aistudio.google.com/app/apikey'
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    apiBase: 'https://api.mistral.ai/v1',
    endpoints: openAiEndpoints,
    documentationUrl: 'https://docs.mistral.ai/api',
    apiKeyUrl: 'https://console.mistral.ai/api-keys'
  },
  {
    id: 'apipie',
    name: 'APIpie',
    apiBase: 'https://apipie.ai',
    endpoints: openAiEndpoints,
    documentationUrl: 'https://apipie.ai/',
    apiKeyUrl: 'https://apipie.ai/dashboard/profile/api-keys'
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    apiBase: 'https://openrouter.ai/api',
    endpoints: openAiEndpoints,
    image: {
      endpoint: '/v1/images'
    },
    documentationUrl: 'https://openrouter.ai/docs/quickstart',
    apiKeyUrl: 'https://openrouter.ai/settings/keys'
  },
  {
    id: 'orcarouter',
    name: 'OrcaRouter',
    apiBase: 'https://api.orcarouter.ai',
    endpoints: openAiEndpoints,
    documentationUrl: 'https://docs.orcarouter.ai/'
  },
  {
    id: 'martllm',
    name: 'MartLLM',
    apiBase: 'https://api.martllm.com',
    endpoints: openAiEndpoints,
    documentationUrl: 'https://martllm.com/docs',
    apiKeyUrl: 'https://martllm.com/dashboard/keys'
  },
  {
    id: 'infron',
    name: 'Infron',
    apiBase: 'https://llm.onerouter.pro',
    endpoints: openAiEndpoints,
    documentationUrl: 'https://infron.ai/docs/frameworks-and-integrations/openai-sdk',
    apiKeyUrl: 'https://infron.ai/dashboard/apiKeys',
    compatibilityNotice:
      'Infron publishes a public model list. Loading it does not verify your key or access to a particular model.'
  },
  {
    id: 'atlascloud',
    name: 'Atlas Cloud',
    apiBase: 'https://api.atlascloud.ai',
    endpoints: openAiEndpoints,
    documentationUrl: 'https://www.atlascloud.ai/docs',
    apiKeyUrl: 'https://console.atlascloud.ai/api-keys'
  },
  {
    id: 'voight',
    name: 'Voight',
    apiBase: 'https://gateway.voight.xyz',
    endpoints: { ...openAiEndpoints, key: '/v1/key' },
    documentationUrl: 'https://docs.voight.xyz/gateway/quickstart',
    apiKeyUrl: 'https://dashboard.voight.xyz/keys'
  },
  {
    id: 'bf16',
    name: 'BF16.ai',
    apiBase: 'https://api.bf16.ai',
    endpoints: openAiEndpoints,
    documentationUrl: 'https://bf16.ai/docs',
    apiKeyUrl: 'https://bf16.ai/docs/api-keys'
  },
  {
    id: 'gutsverse',
    name: 'Guts Verse',
    apiBase: 'https://api.gutsverse.com',
    endpoints: { ...openAiEndpoints, key: '/v1/key' },
    documentationUrl: 'https://gutsverse.com/docs',
    apiKeyUrl: 'https://gutsverse.com/console'
  },
  {
    id: 'wafer',
    name: 'Wafer',
    apiBase: 'https://pass.wafer.ai',
    endpoints: openAiEndpoints,
    documentationUrl: 'https://docs.wafer.ai/serverless',
    apiKeyUrl: 'https://app.wafer.ai'
  },
  {
    id: 'quicksilverpro',
    name: 'QuickSilver Pro',
    apiBase: 'https://api.quicksilverpro.io',
    endpoints: openAiEndpoints,
    documentationUrl: 'https://quicksilverpro.io/docs/',
    apiKeyUrl: 'https://quicksilverpro.io/dashboard/'
  },
  {
    id: 'atmorouter',
    name: 'AtmoRouter',
    apiBase: 'https://atmorouter.dev',
    endpoints: openAiEndpoints,
    documentationUrl: 'https://atmorouter.dev/docs',
    apiKeyUrl: 'https://atmorouter.dev/dashboard/keys'
  },
  {
    id: 'custom',
    name: 'Custom OpenAI-compatible',
    apiBase: '',
    endpoints: openAiEndpoints,
    image: {
      endpoint: '/v1/images/generations',
      responseFormat: 'b64_json'
    },
    documentationUrl: 'https://platform.openai.com/docs/api-reference'
  }
]

const providerLookup = providers.reduce(
  (lookup, provider) => {
    lookup[provider.id] = provider
    return lookup
  },
  {} as Record<ProviderId, Provider>
)

export const isProviderId = (value: unknown): value is ProviderId => {
  return typeof value === 'string' && Object.hasOwn(providerLookup, value)
}

export const getProvider = (providerId: ProviderId): Provider => {
  return providerLookup[providerId] || providerLookup.openai
}

export const resolveImageModel = (providerId: ProviderId, configuredModel = ''): string => {
  const imageProvider = getProvider(providerId).image
  if (!imageProvider) return ''
  return configuredModel.trim() || imageProvider.suggestedModel || ''
}

export const normalizeApiBase = (apiBase: string): string => {
  return apiBase.trim().replace(/\/+$/, '')
}

// Only reuse a key for the provider and full API base it was entered for.
// Different paths on the same host can route to different services.
export const apiKeyForProvider = (
  connection: ProviderConnection,
  provider: ProviderId,
  apiBase: string
): string => {
  const base = normalizeApiBase(apiBase)
  if (!base || connection.provider !== provider || normalizeApiBase(connection.apiBase) !== base)
    return ''
  return connection.apiKey
}

export const inferProviderId = (apiBase: string): ProviderId => {
  const normalized = normalizeApiBase(apiBase)
  if (!normalized) return 'openai'
  try {
    const { hostname } = new URL(normalized)
    if (hostname === 'api.anthropic.com') return 'anthropic'
    if (hostname === 'api.x.ai') return 'xai'
    if (hostname === 'generativelanguage.googleapis.com') return 'gemini'
    if (hostname === 'api.mistral.ai') return 'mistral'
    if (hostname === 'apipie.ai') return 'apipie'
    if (hostname === 'openrouter.ai') return 'openrouter'
    if (hostname === 'api.orcarouter.ai') return 'orcarouter'
    if (hostname === 'api.martllm.com') return 'martllm'
    if (hostname === 'llm.onerouter.pro') return 'infron'
    if (hostname === 'api.openai.com') return 'openai'
    if (hostname === 'api.atlascloud.ai') return 'atlascloud'
    if (hostname === 'gateway.voight.xyz') return 'voight'
    if (hostname === 'api.bf16.ai') return 'bf16'
    if (hostname === 'api.gutsverse.com') return 'gutsverse'
    if (hostname === 'pass.wafer.ai') return 'wafer'
    if (hostname === 'api.quicksilverpro.io') return 'quicksilverpro'
    if (hostname === 'atmorouter.dev') return 'atmorouter'
    return 'custom'
  } catch {
    return 'custom'
  }
}

export const joinApiUrl = (apiBase: string, endpoint: string): string => {
  const base = normalizeApiBase(apiBase)
  let path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`
  if (base.endsWith('/v1') && path.startsWith('/v1/')) {
    path = path.slice(3)
  }
  return base + path
}

// Hosted providers always need a key. A custom endpoint may be a local
// OpenAI-compatible server that runs without authentication.
export const providerRequiresApiKey = (providerId: ProviderId): boolean => {
  return providerId !== 'custom'
}

export const isProviderConfigured = (
  providerId: ProviderId,
  apiBase: string,
  apiKey: string
): boolean => {
  if (!normalizeApiBase(apiBase || '')) return false
  return !providerRequiresApiKey(providerId) || !!(apiKey || '').trim()
}

export const getProviderHeaders = (
  providerId: ProviderId,
  apiKey: string,
  json = true
): Record<string, string> => {
  const provider = getProvider(providerId)
  const key = (apiKey || '').trim()
  return {
    ...(key ? { Authorization: `Bearer ${key}` } : {}),
    ...(key && provider.apiKeyHeader ? { [provider.apiKeyHeader]: key } : {}),
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    ...provider.headers
  }
}

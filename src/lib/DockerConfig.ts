import { isProviderId, normalizeApiBase, type ProviderId } from './providers/openai/providers.ts'

const endpointNames = ['models', 'completions', 'generations', 'embeddings'] as const
type Endpoints = Partial<Record<(typeof endpointNames)[number], string>>

type DockerConfig = {
  provider?: ProviderId
  apiBase?: string
  endpoints?: Endpoints
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function parseDockerConfig(value: unknown): DockerConfig {
  if (!isObject(value)) throw new Error('Expected a config object')
  const { apiBase, provider = apiBase ? 'custom' : undefined, endpoints } = value
  if (provider !== undefined && !isProviderId(provider)) throw new Error('Invalid provider')
  const config: DockerConfig = { provider }
  if (apiBase !== undefined) {
    if (provider !== 'custom' || typeof apiBase !== 'string') throw new Error('Invalid API base')
    const url = new URL(apiBase)
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password)
      throw new Error('Invalid API base')
    config.apiBase = normalizeApiBase(apiBase)
  }
  if (endpoints !== undefined) {
    if (!config.apiBase || !isObject(endpoints))
      throw new Error('Expected endpoints for a custom API base')
    for (const [name, path] of Object.entries(endpoints)) {
      if (
        !endpointNames.some((key) => key === name) ||
        typeof path !== 'string' ||
        !path.startsWith('/') ||
        path.startsWith('//') ||
        path.includes('\\')
      )
        throw new Error('Invalid endpoint path')
    }
    config.endpoints = endpoints as Endpoints
  }
  return config
}

export function endpointOverrides(
  config: DockerConfig | null,
  provider: ProviderId,
  apiBase: string
) {
  if (provider === 'custom' && config?.apiBase === normalizeApiBase(apiBase))
    return config.endpoints
}

export let dockerConfig: DockerConfig | null = {}

export async function loadDockerConfig() {
  try {
    const response = await fetch('./config.json', {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000)
    })
    if (!response.ok) throw new Error('Missing config.json')
    dockerConfig = parseDockerConfig(await response.json())
  } catch {
    dockerConfig = null
  }
}

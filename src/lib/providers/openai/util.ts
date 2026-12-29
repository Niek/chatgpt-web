import { apiKeyStorage, getApiBase, getApiKey, getProviderId, hasApiAccess } from '../../Storage'
import { get } from 'svelte/store'
import type { ModelDetail } from '../../Types'
import { getEndpointModels } from '../../ApiUtil'
import { getProvider, getProviderHeaders, joinApiUrl, type ProviderId } from './providers'

type ResponseModels = {
  object?: string
  data: {
    id: string
  }[]
}

let availableModels: Record<string, boolean> | undefined

let _resetSupportedModelsTimer: ReturnType<typeof setTimeout> | undefined

export const set = (opt: Record<string, any>) => {
  resetSupportedModels()
  apiKeyStorage.set(opt.apiKey || '')
}

export const resetSupportedModels = () => {
  availableModels = undefined
  clearTimeout(_resetSupportedModelsTimer)
}

type ProviderConnection = {
  provider: ProviderId
  apiBase: string
  apiKey: string
}

const fetchJson = async <T>(
  { provider, apiBase, apiKey }: ProviderConnection,
  endpoint: string
): Promise<T> => {
  const response = await fetch(joinApiUrl(apiBase, endpoint), {
    method: 'GET',
    headers: getProviderHeaders(provider, apiKey)
  })
  const result = (await response.json().catch(() => ({}))) as T & {
    error?: { message?: string }
  }
  if (!response.ok) {
    const detail = result.error?.message || response.statusText || 'Unknown error'
    throw new Error(`${response.status} ${detail}`)
  }
  return result
}

const fetchModels = async (connection: ProviderConnection): Promise<ResponseModels> => {
  const result = await fetchJson<ResponseModels>(
    connection,
    getEndpointModels(connection.provider, connection.apiBase)
  )
  if (!Array.isArray(result.data)) {
    throw new Error('The provider returned an invalid models response.')
  }
  return result
}

export const testProviderConnection = async (connection: ProviderConnection): Promise<number> => {
  const keyEndpoint = getProvider(connection.provider).endpoints.key
  if (keyEndpoint) await fetchJson(connection, keyEndpoint)
  const result = await fetchModels(connection)
  return result.data.length
}

export const getSupportedModels = async (): Promise<Record<string, boolean>> => {
  if (availableModels) return availableModels
  if (!get(hasApiAccess)) return {}
  try {
    const result = await fetchModels({
      provider: getProviderId(),
      apiBase: getApiBase(),
      apiKey: getApiKey()
    })
    availableModels = result.data.reduce(
      (a, v) => {
        a[v.id] = true
        return a
      },
      {} as Record<string, boolean>
    )
    return availableModels
  } catch (e) {
    console.error(e)
    availableModels = {}
    clearTimeout(_resetSupportedModelsTimer)
    _resetSupportedModelsTimer = setTimeout(() => {
      availableModels = undefined
    }, 1000)
    return availableModels
  }
}

export const checkModel = async (modelDetail: ModelDetail) => {
  const supportedModels = await getSupportedModels()
  modelDetail.enabled = !!supportedModels[modelDetail.modelQuery || '']
}

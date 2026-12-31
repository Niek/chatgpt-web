import { apiKeyStorage, getApiBase, getApiKey, getProviderId, hasApiAccess } from '../../Storage'
import { get } from 'svelte/store'
import type { ModelDetail } from '../../Types'
import { getEndpointModels } from '../../ApiUtil'
import { getProvider, type ProviderConnection } from './providers'
import { fetchProviderJson, fetchModelList } from './discovery'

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

const fetchModels = (connection: ProviderConnection) =>
  fetchModelList(connection, getEndpointModels(connection.provider, connection.apiBase))

export const testProviderConnection = async (connection: ProviderConnection): Promise<number> => {
  const keyEndpoint = getProvider(connection.provider).endpoints.key
  if (keyEndpoint) await fetchProviderJson(connection, keyEndpoint)
  const models = await fetchModels(connection)
  return models.length
}

export const getSupportedModels = async (): Promise<Record<string, boolean>> => {
  if (availableModels) return availableModels
  if (!get(hasApiAccess)) return {}
  try {
    const models = await fetchModels({
      provider: getProviderId(),
      apiBase: getApiBase(),
      apiKey: getApiKey()
    })
    availableModels = models.reduce(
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

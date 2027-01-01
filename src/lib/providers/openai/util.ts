import { apiKeyStorage, getApiBase, getApiKey, getProviderId, hasApiAccess } from '../../Storage'
import { get } from 'svelte/store'
import type { ModelDetail } from '../../Types'
import { getEndpointModels } from '../../ApiUtil'
import { getProvider, type ProviderConnection } from './providers'
import { fetchProviderJson, fetchModelList, indexModels } from './discovery'

type ModelCatalog = ReturnType<typeof indexModels>
let availableModels: ModelCatalog | undefined
let catalogRevision = 0

let _resetSupportedModelsTimer: ReturnType<typeof setTimeout> | undefined

export const set = (opt: Record<string, any>) => {
  resetSupportedModels()
  apiKeyStorage.set(opt.apiKey || '')
}

export const resetSupportedModels = () => {
  catalogRevision++
  availableModels = undefined
  clearTimeout(_resetSupportedModelsTimer)
}

const fetchModels = (connection: ProviderConnection, signal?: AbortSignal) =>
  fetchModelList(connection, getEndpointModels(connection.provider, connection.apiBase), signal)

export const testProviderConnection = async (connection: ProviderConnection): Promise<number> => {
  const keyEndpoint = getProvider(connection.provider).endpoints.key
  if (keyEndpoint) await fetchProviderJson(connection, keyEndpoint)
  const models = await fetchModels(connection)
  return models.length
}

export const supportsStreaming = (model: string) =>
  availableModels?.[model]?.supportsStreaming !== false

export const getSupportedModels = async (signal?: AbortSignal): Promise<ModelCatalog> => {
  if (availableModels) return availableModels
  if (!get(hasApiAccess)) return {}
  const revision = catalogRevision
  try {
    const models = await fetchModels(
      {
        provider: getProviderId(),
        apiBase: getApiBase(),
        apiKey: getApiKey()
      },
      signal
    )
    if (revision !== catalogRevision) return {}
    availableModels = indexModels(models)
    return availableModels
  } catch (e) {
    if (signal?.aborted || revision !== catalogRevision) return {}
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
  modelDetail.enabled = Object.hasOwn(supportedModels, modelDetail.modelQuery || '')
}

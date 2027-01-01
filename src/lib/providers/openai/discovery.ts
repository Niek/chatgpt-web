import { getProviderHeaders, joinApiUrl, type ProviderConnection } from './providers.ts'

type CatalogModel = { id: string; supports_streaming?: boolean }

export const indexModels = (models: CatalogModel[]) =>
  Object.fromEntries(
    models.map((model) => [model.id, { supportsStreaming: model.supports_streaming !== false }])
  )

export const fetchProviderJson = async (
  { provider, apiBase, apiKey }: ProviderConnection,
  endpoint: string,
  signal?: AbortSignal
) => {
  const response = await fetch(joinApiUrl(apiBase, endpoint), {
    method: 'GET',
    signal,
    headers: getProviderHeaders(provider, apiKey)
  })
  if (!response.ok) throw new Error(`${response.status} ${response.statusText || 'Request failed'}`)

  const result = await response.json().catch(() => {
    throw new Error('The provider returned invalid JSON.')
  })
  // A gateway can report a failure alongside partial data, even with HTTP 200.
  if (result?.error) throw new Error('The provider returned an error.')
  return result
}

export const fetchModelList = async (
  connection: ProviderConnection,
  endpoint: string,
  signal?: AbortSignal
): Promise<CatalogModel[]> => {
  const result = await fetchProviderJson(connection, endpoint, signal)
  const models = result?.data
  if (!Array.isArray(models) || models.some((m) => typeof m?.id !== 'string' || !m.id.trim())) {
    throw new Error('The provider returned an invalid models response.')
  }
  if (connection.provider === 'infron') {
    if (result.success !== true) throw new Error('Infron could not load the model list.')
    // Infron also lists media and models that only support Responses.
    return models.filter(
      (model) =>
        model.category_type === 'LLM' &&
        !model.deprecated &&
        !model.is_display_only &&
        Array.isArray(model.supported_endpoint_types) &&
        model.supported_endpoint_types.includes('openai')
    )
  }
  return models
}

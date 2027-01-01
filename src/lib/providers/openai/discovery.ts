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

// Catalogs can omit capabilities or use a different shape. Only act on explicit metadata.
const labels = (value: unknown): string[] | undefined => {
  if (
    !Array.isArray(value) ||
    !value.length ||
    !value.every((v) => typeof v === 'string' && v.trim())
  )
    return undefined
  return value.map((v) => v.trim().toLowerCase())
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
  if (connection.provider === 'infron' && result.success !== true) {
    throw new Error('Infron could not load the model list.')
  }
  return models.filter((model) => {
    const types = labels(model.supported_endpoint_types)
    if (connection.provider === 'infron') {
      // Infron also uses the OpenAI route for media and reranking.
      if (model.category_type !== 'LLM' || model.deprecated || model.is_display_only || !types)
        return false
    }
    if (types && !types.includes('openai')) return false
    if (model.capabilities?.chat_completion === false) return false
    const apis = labels(model.supported_apis)
    if (apis && !apis.includes('chat.completions')) return false

    // OpenRouter and MartLLM advertise paths with different base prefixes.
    const paths = labels(model.endpoints)
    if (
      paths?.every((path) => path.startsWith('/')) &&
      !paths.some((path) => /\/chat\/completions\/?$/.test(path))
    )
      return false

    const outputs = labels(model.output_modalities) ?? labels(model.architecture?.output_modalities)
    return !outputs || outputs.includes('text')
  })
}

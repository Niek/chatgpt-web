import { getProviderHeaders, joinApiUrl, type ProviderId } from './providers.ts'

export type ProviderConnection = {
  provider: ProviderId
  apiBase: string
  apiKey: string
}

export const fetchProviderJson = async (
  { provider, apiBase, apiKey }: ProviderConnection,
  endpoint: string
) => {
  const response = await fetch(joinApiUrl(apiBase, endpoint), {
    method: 'GET',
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
  endpoint: string
): Promise<{ id: string }[]> => {
  const result = await fetchProviderJson(connection, endpoint)
  const models = result?.data
  if (!Array.isArray(models) || models.some((m) => typeof m?.id !== 'string' || !m.id.trim())) {
    throw new Error('The provider returned an invalid models response.')
  }
  return models
}

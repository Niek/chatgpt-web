import { dockerConfig, endpointOverrides } from './DockerConfig'
import { getProvider, type ProviderId } from './providers/openai/providers'

// Environment overrides remain useful for custom OpenAI-compatible APIs.
export const getEndpointCompletions = (providerId: ProviderId, apiBase: string): string =>
  endpointOverrides(dockerConfig, providerId, apiBase)?.completions ||
  import.meta.env.VITE_ENDPOINT_COMPLETIONS ||
  getProvider(providerId).endpoints.completions
export const getImageEndpoint = (providerId: ProviderId, apiBase: string): string | undefined =>
  endpointOverrides(dockerConfig, providerId, apiBase)?.generations ||
  import.meta.env.VITE_ENDPOINT_GENERATIONS ||
  getProvider(providerId).image?.endpoint
export const getEndpointModels = (providerId: ProviderId, apiBase: string): string =>
  endpointOverrides(dockerConfig, providerId, apiBase)?.models ||
  import.meta.env.VITE_ENDPOINT_MODELS ||
  getProvider(providerId).endpoints.models
export const getEndpointEmbeddings = (providerId: ProviderId, apiBase: string): string =>
  endpointOverrides(dockerConfig, providerId, apiBase)?.embeddings ||
  import.meta.env.VITE_ENDPOINT_EMBEDDINGS ||
  getProvider(providerId).endpoints.embeddings

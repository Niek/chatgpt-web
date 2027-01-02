import type { ChatCompletionResponse } from '../../ChatCompletionResponse'
import type { ChatRequest } from '../../ChatRequest.svelte'
import { getEndpoint } from '../../Models'
import { getApiBase, getApiKey, getProviderId } from '../../Storage'
import type { ChatCompletionOpts, GeneratedImage, Request, Usage } from '../../Types'
import { getImageEndpoint } from '../../ApiUtil'
import { getProvider, getProviderHeaders, joinApiUrl, resolveImageModel } from './providers'
import { readChatStream } from './stream'

export const chatRequest = async (
  request: Request,
  chatRequest: ChatRequest,
  chatResponse: ChatCompletionResponse,
  opts: ChatCompletionOpts
): Promise<ChatCompletionResponse> => {
  // OpenAI Request
  const model = await chatRequest.getModel()
  const signal = chatRequest.controller.signal
  const abortListener = () => {
    chatRequest.updating = false
    chatRequest.updatingMessage = ''
    chatResponse.updateFromError('User aborted request.')
  }
  if (signal.aborted) {
    abortListener()
    return chatResponse
  }
  signal.addEventListener('abort', abortListener, { once: true })
  const fetchOptions = {
    method: 'POST',
    headers: getProviderHeaders(getProviderId(), getApiKey()),
    body: JSON.stringify(request),
    signal
  }

  if (opts.streaming) {
    // Return the response immediately so callers can observe the stream as it arrives.
    fetchOptions.headers.Accept = 'text/event-stream'
    fetch(getEndpoint(model), fetchOptions)
      .then(async (response) => {
        const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
        if (!response.ok || mime !== 'text/event-stream' || !response.body) {
          return chatRequest.handleError(response)
        }
        await readChatStream(response.body, (data) => {
          if (signal.aborted || chatResponse.hasError() || chatResponse.hasFinished()) return
          chatRequest.updating = 1 // hide indicator, but still signal we're updating
          chatRequest.updatingMessage = ''
          chatResponse.updateFromAsyncResponse(data)
        })
        if (!signal.aborted) chatResponse.updateFromClose()
      })
      .catch((err) => {
        if (!signal.aborted) chatResponse.updateFromError(err.message)
      })
      .finally(() => signal.removeEventListener('abort', abortListener))
  } else {
    try {
      const response = await fetch(getEndpoint(model), fetchOptions)
      if (!response.ok) await chatRequest.handleError(response)
      else chatResponse.updateFromSyncResponse(await response.json())
    } finally {
      signal.removeEventListener('abort', abortListener)
    }
  }
  return chatResponse
}

type ResponseImageDetail = {
  b64_json?: string
  media_type?: string
  mime_type?: string
}

type RequestImageGeneration = {
  prompt: string
  model: string
  n: number
  response_format?: 'b64_json'
}

type ResponseImageGeneration = {
  data?: ResponseImageDetail[]
  usage?: Partial<Usage> & {
    input_tokens?: number
    output_tokens?: number
  }
}

const normalizeImageUsage = (usage?: ResponseImageGeneration['usage']): Usage => {
  const promptTokens = usage?.prompt_tokens ?? usage?.input_tokens ?? 0
  const completionTokens = usage?.completion_tokens ?? usage?.output_tokens ?? 0
  return {
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    total_tokens: usage?.total_tokens ?? promptTokens + completionTokens
  }
}

const normalizeMediaType = (mediaType?: string): string => {
  if (!mediaType) return 'image/png'
  if (mediaType.includes('/')) return mediaType
  return `image/${mediaType === 'jpg' ? 'jpeg' : mediaType}`
}

export const imageRequest = async (
  chatRequest: ChatRequest,
  chatResponse: ChatCompletionResponse,
  opts: ChatCompletionOpts
): Promise<ChatCompletionResponse> => {
  const chat = chatRequest.getChat()
  const chatSettings = chat.settings
  const count = opts.count || 1
  const prompt = opts.prompt || ''
  const providerId = getProviderId()
  const provider = getProvider(providerId)
  const apiBase = getApiBase()
  const endpoint = getImageEndpoint(providerId, apiBase)
  if (!endpoint) {
    chatResponse.updateFromError(`Image generation is not supported by ${provider.name}.`)
    return chatResponse
  }
  chatRequest.updating = true
  chatRequest.updatingMessage = 'Generating Image...'
  const imageModel = resolveImageModel(providerId, chatSettings.imageGenerationModel)
  if (!imageModel) {
    chatResponse.updateFromError(`Choose an image model for ${provider.name}.`)
    return chatResponse
  }
  const request: RequestImageGeneration = {
    prompt,
    model: imageModel,
    n: count,
    ...(provider.image?.responseFormat ? { response_format: provider.image.responseFormat } : {})
  }
  const signal = chatRequest.controller.signal
  const abortListener = () => {
    chatRequest.updating = false
    chatRequest.updatingMessage = ''
    chatResponse.updateFromError('User aborted request.')
  }
  signal.addEventListener('abort', abortListener)
  // Create request
  const fetchOptions = {
    method: 'POST',
    headers: getProviderHeaders(providerId, getApiKey()),
    body: JSON.stringify(request),
    signal
  }

  try {
    const response = await fetch(joinApiUrl(apiBase, endpoint), fetchOptions)
    if (!response.ok) await chatRequest.handleError(response)

    const json = (await response.json()) as ResponseImageGeneration
    if (!Array.isArray(json.data) || !json.data.length) {
      throw new Error('The provider returned an invalid image response.')
    }
    const images = json.data.map((image): GeneratedImage => {
      if (!image.b64_json) {
        throw new Error('The provider returned an image without base64 data.')
      }
      return {
        b64image: image.b64_json,
        mediaType: normalizeMediaType(image.media_type || image.mime_type)
      }
    })
    await chatResponse.updateImageFromSyncResponse(
      images,
      prompt,
      imageModel,
      normalizeImageUsage(json.usage)
    )
  } catch (e) {
    const error = e instanceof Error ? e : new Error(String(e))
    chatResponse.updateFromError(error.message)
    throw error
  } finally {
    signal.removeEventListener('abort', abortListener)
  }
  return chatResponse
}

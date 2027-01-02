import { createParser } from 'eventsource-parser'
import type { Response as ChatResponse } from '../../Types'

export async function readChatStream(
  body: ReadableStream<Uint8Array>,
  onChunk: (chunk: ChatResponse) => void
) {
  let finished = false
  const parser = createParser({
    maxBufferSize: 1024 * 1024,
    onError(error) {
      if (error.type === 'max-buffer-size-exceeded') throw error
    },
    onEvent({ data }) {
      const payload = data.trim()
      if (finished || !payload) return
      if (payload === '[DONE]') finished = true
      else onChunk(JSON.parse(payload))
    }
  })
  const decoder = new TextDecoder()
  const reader = body.getReader()
  try {
    while (!finished) {
      const { done, value } = await reader.read()
      if (done) return
      parser.feed(decoder.decode(value, { stream: true }))
    }
  } finally {
    // Stop reading on [DONE] or invalid JSON even if the provider keeps the connection open.
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

// fetch-event-source dispatches a message for every blank line, including the
// one ending an SSE comment such as ": keepalive", so those arrive with empty
// data. Comments carry no payload and must be skipped, like the [DONE] marker.
export const parseStreamChunk = (data: string): any => {
  if (!data.trim() || data === '[DONE]') return undefined
  return JSON.parse(data)
}

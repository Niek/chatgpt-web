import type { Message } from './Types'

// Some IMEs report the confirming key as 229 after composition has already ended.
export const isComposing = (event: KeyboardEvent) => event.isComposing || event.keyCode === 229

export const shouldSendMessage = (event: KeyboardEvent, ctrlEnterToSend: boolean) =>
  event.key === 'Enter' &&
  !event.shiftKey &&
  !isComposing(event) &&
  (!ctrlEnterToSend || event.ctrlKey || event.metaKey)

export const canContinueReply = (message: Message) =>
  message.role === 'assistant' &&
  !message.suppress &&
  !message.summarized &&
  !message.summary &&
  (message.finish_reason === 'length' || message.finish_reason === 'abort')

// The caller excludes the pinned prefix from history but includes it in promptTokens.
export function trimFifoHistory(
  history: Message[],
  limits: { promptTokens: number; maxTokens: number; threshold: number; pinBottom: number },
  countTokens: (message: Message) => number
) {
  const { maxTokens, threshold, pinBottom } = limits
  let size = limits.promptTokens
  let drop = 0
  // Keep the latest input. Only cross the recent-message boundary at the model limit.
  while (history.length - drop > 1) {
    const aboveThreshold = size >= threshold && history.length - drop > pinBottom
    if (!aboveThreshold && size < maxTokens) break
    size -= countTokens(history[drop])
    drop++
  }
  // Leave history intact if even the required messages cannot fit.
  if (size >= maxTokens) return
  for (let i = 0; i < drop; i++) history[i].suppress = true
}

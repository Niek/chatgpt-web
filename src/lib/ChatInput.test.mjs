import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildChatRequest,
  canContinueReply,
  isComposing,
  shouldSendMessage,
  trimFifoHistory
} from './ChatInput.ts'

test('IME confirmation is distinct from ordinary Enter', () => {
  assert.equal(isComposing({ isComposing: true, keyCode: 13 }), true)
  assert.equal(isComposing({ isComposing: false, keyCode: 229 }), true)
  assert.equal(isComposing({ isComposing: false, keyCode: 13 }), false)
})

test('only active, unfinished assistant replies can be continued', () => {
  const reply = { role: 'assistant', finish_reason: 'length' }
  assert.equal(canContinueReply(reply), true)
  assert.equal(canContinueReply({ ...reply, finish_reason: 'abort' }), true)
  for (const change of [
    { role: 'user' },
    { finish_reason: 'stop' },
    { finish_reason: undefined },
    { suppress: true },
    { summarized: ['summary'] },
    { summary: ['previous'] }
  ]) {
    assert.equal(canContinueReply({ ...reply, ...change }), false)
  }
})

function trimmed(sizes, options = {}) {
  const history = sizes.map((tokens) => ({ tokens }))
  const promptTokens = sizes.reduce((sum, size) => sum + size, 0)
  trimFifoHistory(
    history,
    { promptTokens, maxTokens: 128000, threshold: 3000, pinBottom: 6, ...options },
    (message) => message.tokens
  )
  return history.filter((message) => !message.suppress).map((message) => message.tokens)
}

test('FIFO respects recent pins at the soft threshold but makes room for a reply at the model limit', () => {
  assert.deepEqual(trimmed([2000, 2000, 1]), [2000, 2000, 1])
  assert.deepEqual(trimmed([2000, 2000, 1], { pinBottom: 2 }), [2000, 1])
  assert.deepEqual(trimmed([1, 65000, 1, 65000, 1, 1, 2]), [1, 65000, 1, 1, 2])
  assert.deepEqual(trimmed([127999, 1], { threshold: 200000 }), [1])
})

test('FIFO leaves history unchanged if the pinned prefix and latest input alone fill the context', () => {
  assert.deepEqual(trimmed([10, 5], { promptTokens: 128010 }), [10, 5])
  assert.deepEqual(trimmed([128001]), [128001])
})

test('the optional send shortcut preserves newlines and IME confirmation', () => {
  const enter = { key: 'Enter', ctrlKey: false, metaKey: false }
  assert.equal(shouldSendMessage(enter, false), true)
  assert.equal(shouldSendMessage(enter, true), false)
  for (const modifier of ['ctrlKey', 'metaKey']) {
    const shortcut = { ...enter, [modifier]: true }
    assert.equal(shouldSendMessage(shortcut, true), true)
    for (const change of [
      { shiftKey: true },
      { isComposing: true },
      { keyCode: 229 },
      { key: 'a' }
    ]) {
      assert.equal(shouldSendMessage({ ...shortcut, ...change }, true), false)
      assert.equal(shouldSendMessage({ ...enter, ...change }, false), false)
    }
  }
})

test('single replies, streams and title or summary requests omit n entirely', () => {
  const model = 'gpt-6.2-sol'
  const messages = [{ role: 'user', content: 'Hello' }]
  for (const [streaming, summaryRequest, n] of [
    [true, false, undefined],
    [true, false, 3],
    [false, true, 1],
    [false, true, 3],
    [true, true, 3],
    [false, false, 1],
    [false, false, undefined]
  ]) {
    const request = buildChatRequest(messages, { model, n }, { streaming, summaryRequest })
    assert.deepEqual(request, { model, messages, stream: streaming })
  }
})

test('ordinary non-streaming requests preserve an explicit multiple-choice count', () => {
  const settings = { model: 'gpt-4o', n: 3 }
  const request = buildChatRequest([], settings, { streaming: false })
  assert.equal(request.n, 3)
})

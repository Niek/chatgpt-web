import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseStreamChunk } from './stream.ts'

test('SSE comment events (empty data) and [DONE] are skipped', () => {
  assert.equal(parseStreamChunk(''), undefined)
  assert.equal(parseStreamChunk('\n'), undefined)
  assert.equal(parseStreamChunk('[DONE]'), undefined)
})

test('data chunks are parsed', () => {
  assert.deepEqual(parseStreamChunk('{"choices":[{"delta":{"content":"hi"}}]}'), {
    choices: [{ delta: { content: 'hi' } }]
  })
})

test('malformed chunks still throw', () => {
  assert.throws(() => parseStreamChunk('{"choices":'), SyntaxError)
})

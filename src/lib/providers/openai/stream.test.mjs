import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readChatStream } from './stream.ts'

test('decodes split UTF-8, CRLF and multiline SSE fields, ignoring keepalives and empty data', async () => {
  const text =
    ': ping\r\n\r\ndata: \r\n\r\ndata: {"choices":\r\ndata: [{"delta":{"content":"hi 👋"}}]}\r\n\r\n'
  const body = new ReadableStream({
    start(controller) {
      for (const byte of new TextEncoder().encode(text)) controller.enqueue(Uint8Array.of(byte))
      controller.close()
    }
  })
  const chunks = []
  await readChatStream(body, (chunk) => chunks.push(chunk))
  assert.deepEqual(chunks, [{ choices: [{ delta: { content: 'hi 👋' } }] }])
  assert.equal(body.locked, false)
})

test('[DONE] ends an open stream and discards trailing events', async () => {
  let cancelled = false
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('data: {}\n\ndata: [DONE]\n\ndata: invalid\n\n'))
    },
    cancel() {
      cancelled = true
    }
  })
  const chunks = []
  await readChatStream(body, (chunk) => chunks.push(chunk))
  assert.deepEqual(chunks, [{}])
  assert.equal(cancelled, true)
  assert.equal(body.locked, false)
})

test('malformed JSON fails the stream', async () => {
  const { body } = new Response('data: {"choices":\n\n')
  await assert.rejects(readChatStream(body, assert.fail), SyntaxError)
  assert.equal(body.locked, false)
})

test('aborting a pending read preserves the abort error and releases the reader', async () => {
  const { readable, writable } = new TransformStream()
  const pending = readChatStream(readable, assert.fail)
  assert.equal(readable.locked, true)
  const reason = new DOMException('Aborted', 'AbortError')
  await writable.abort(reason)
  await assert.rejects(pending, (error) => error === reason)
  assert.equal(readable.locked, false)
})

test('an unfinished event cannot grow without bound', async () => {
  const { body } = new Response('data: ' + 'x'.repeat(1024 * 1024 + 1))
  await assert.rejects(readChatStream(body, assert.fail), { type: 'max-buffer-size-exceeded' })
})

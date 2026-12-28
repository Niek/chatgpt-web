import assert from 'node:assert/strict'
import { once } from 'node:events'
import { after, before, test } from 'node:test'
import { createMockServer } from './server.mjs'

const server = createMockServer()
let base

before(async () => {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  base = 'http://127.0.0.1:' + server.address().port
})

after(() => server.close())

const post = (path, body) => fetch(base + path, { method: 'POST', body: JSON.stringify(body) })
const chat = (content, stream = false) =>
  post('/v1/chat/completions', {
    model: 'mock-model',
    messages: [{ role: 'user', content }],
    stream
  })

test('browsers can discover the mock model and send authorized requests', async () => {
  const preflight = await fetch(base + '/v1/models', { method: 'OPTIONS' })
  assert.equal(preflight.status, 204)
  assert.match(preflight.headers.get('access-control-allow-headers'), /authorization/i)
  const { data } = await (await fetch(base + '/v1/models')).json()
  assert(data.some((model) => model.id === 'mock-model'))
})

test('streamed deltas reproduce the requested text and terminate with a stop and DONE', async () => {
  const response = await chat('l2', true)
  assert.equal(response.headers.get('content-type'), 'text/event-stream')
  const events = (await response.text()).trim().split('\n\n')
  assert.equal(events.pop(), 'data: [DONE]')
  const choices = events.map((event) => JSON.parse(event.slice(6)).choices[0])
  assert.equal(choices.pop().finish_reason, 'stop')
  assert(choices.length > 1)
  const text = choices.map((choice) => choice.delta.content).join('')
  assert.equal(text.split('\n').length, 2)
  assert.equal(text, (await (await chat('l2')).json()).choices[0].message.content)
})

test('markup fixtures and both image routes work without credentials', async () => {
  for (const tag of ['html', 'svg']) {
    const { choices } = await (await chat('mock ' + tag)).json()
    assert.match(choices[0].message.content, tag === 'html' ? /<strong>/ : /<svg /)
  }
  for (const path of ['/v1/images', '/v1/images/generations']) {
    const { data, usage } = await (await post(path, { n: 5 })).json()
    assert.equal(data.length, 4)
    assert.equal(usage.total_tokens, 5)
    assert.equal(Buffer.from(data[0].b64_json, 'base64').toString('ascii', 1, 4), 'PNG')
  }
})

test('rejects invalid chat input without taking down the server', async () => {
  assert.equal((await post('/v1/chat/completions', { messages: [] })).status, 400)
  assert.equal((await post('/', { ok: true })).status, 200)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchModelList, fetchProviderJson } from './discovery.ts'
import { getProvider } from './providers.ts'

const { id: provider, apiBase, endpoints } = getProvider('voight')
const connection = { provider, apiBase, apiKey: 'test-only' }

test('Infron keeps qualified chat IDs and rejects a failed catalog', async (t) => {
  const infron = getProvider('infron')
  const config = { provider: infron.id, apiBase: infron.apiBase, apiKey: 'fixture' }
  const chat = {
    id: 'openai/gpt-4o-mini',
    category_type: 'LLM',
    supported_endpoint_types: ['openai']
  }
  const data = [
    chat,
    { ...chat, id: 'image', category_type: 'Text to Image' },
    { ...chat, id: 'preview', is_display_only: true },
    { ...chat, id: 'legacy', deprecated: true },
    { ...chat, id: 'responses', supported_endpoint_types: ['openai-response'] }
  ]
  let success = true
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://llm.onerouter.pro/v1/models')
    assert.equal(options.headers.Authorization, 'Bearer fixture')
    return Response.json({ success, data })
  })
  assert.deepEqual(await fetchModelList(config, infron.endpoints.models), [chat])
  success = false
  await assert.rejects(fetchModelList(config, infron.endpoints.models), /Infron/)
})

test('QuickSilver Pro filters by chat.completions support without affecting custom endpoints', async (t) => {
  const { id, apiBase, endpoints } = getProvider('quicksilverpro')
  const config = { provider: id, apiBase, apiKey: 'fixture' }
  const chat = { id: 'qwen4-35b-a3b', supported_apis: ['responses', 'chat.completions'] }
  const data = [
    chat,
    { id: 'flux.2-pro', supported_apis: ['images.generations'] },
    { id: 'jev-1.13', supported_apis: ['systemone'] },
    { id: 'responses-only', supported_apis: ['responses'] },
    { id: 'malformed', supported_apis: 'chat.completions' },
    { id: 'unspecified' }
  ]
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data }))
  assert.deepEqual(await fetchModelList(config, endpoints.models), [chat])
  assert.deepEqual(await fetchModelList({ ...config, provider: 'custom' }, endpoints.models), data)
})

test('a successful HTTP status does not override a key or catalog error', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: { message: connection.apiKey }, data: [{ id: 'partial' }] })
  )
  const error = { message: 'The provider returned an error.' }
  await assert.rejects(fetchProviderJson(connection, endpoints.key), error)
  await assert.rejects(fetchModelList(connection, endpoints.models), error)
})

test('a rejected key reports the HTTP status without reflecting the response body', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json(
      { error: { message: connection.apiKey } },
      { status: 401, statusText: 'Unauthorized' }
    )
  )
  await assert.rejects(fetchProviderJson(connection, endpoints.key), {
    message: '401 Unauthorized'
  })
})

test('a malformed response does not expose a fragment of the body', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(connection.apiKey))
  await assert.rejects(fetchModelList(connection, endpoints.models), {
    message: 'The provider returned invalid JSON.'
  })
})

test('model discovery accepts empty lists and nullable errors', async (t) => {
  const data = [{ id: 'vendor/model' }]
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json({ data: [] }))
  assert.deepEqual(await fetchModelList(connection, endpoints.models), [])
  request.mock.mockImplementation(async () => Response.json({ error: null, data }))
  assert.deepEqual(await fetchModelList(connection, endpoints.models), data)
})

test('invalid model rows do not count as available models', async (t) => {
  for (const entry of [null, {}, { id: 1 }, { id: ' ' }]) {
    const request = t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ data: [{ id: 'valid' }, entry] })
    )
    await assert.rejects(fetchModelList(connection, endpoints.models), /invalid models response/)
    request.mock.restore()
  }
})

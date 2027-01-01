import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchModelList, fetchProviderJson, indexModels } from './discovery.ts'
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
    { ...chat, id: 'z-ai/glm-5', supports_streaming: false },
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
  const models = await fetchModelList(config, infron.endpoints.models)
  assert.deepEqual(models, [chat, data[1]])
  assert.deepEqual(indexModels(models), {
    'openai/gpt-4o-mini': { supportsStreaming: true },
    'z-ai/glm-5': { supportsStreaming: false }
  })
  success = false
  await assert.rejects(fetchModelList(config, infron.endpoints.models), /Infron/)
})

test('discovery checks advertised chat routes across providers', async (t) => {
  const cases = [
    ['quicksilverpro', 'supported_apis', ['responses', 'chat.completions'], ['images.generations']],
    ['orcarouter', 'supported_endpoint_types', ['anthropic', 'openai'], ['openai-response']],
    ['openrouter', 'endpoints', ['/api/v1/chat/completions'], ['/api/v1/batches']],
    ['martllm', 'endpoints', ['/v1/chat/completions'], ['/v1/embeddings']],
    ['mistral', 'capabilities', { chat_completion: true }, { chat_completion: false }],
    ['custom', 'supported_apis', ['chat.completions'], ['systemone']]
  ]
  let data
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data }))
  for (const [provider, field, supported, unsupported] of cases) {
    const { apiBase, endpoints } = getProvider(provider)
    const chat = { id: 'vendor/chat', [field]: supported, supports_streaming: false }
    const unknown = { id: 'vendor/unknown' }
    data = [chat, { id: 'vendor/other', [field]: unsupported }, unknown]
    const config = { provider, apiBase: apiBase || 'https://example.com', apiKey: 'fixture' }
    assert.deepEqual(await fetchModelList(config, endpoints.models), [chat, unknown], provider)
  }
})

test('discovery requires text output when specified and keeps ambiguous metadata', async (t) => {
  const keep = [
    { id: 'image-input', input_modalities: ['image'], output_modalities: ['Text'] },
    { id: 'mixed', architecture: { output_modalities: ['image', 'text'] } },
    { id: 'unknown', architecture: { output_modalities: null }, endpoints: [] },
    { id: 'malformed', supported_apis: 'chat.completions', output_modalities: [null] },
    { id: 'custom', endpoints: [{ url: '/v1/chat/completions' }] }
  ]
  const data = [
    ...keep,
    { id: 'image-only', architecture: { output_modalities: ['image'] } },
    { id: 'audio-only', output_modalities: ['audio'] },
    { id: 'batch-only', output_modalities: ['text'], endpoints: ['/api/v1/batches'] }
  ]
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data }))
  assert.deepEqual(await fetchModelList(connection, endpoints.models), keep)
})

test('only an explicit false disables streaming for the exact catalog ID', () => {
  const catalog = indexModels([
    { id: 'a/model', supports_streaming: false },
    { id: 'b/model', supports_streaming: true },
    { id: 'a/model-v2' },
    { id: 'unknown', supports_streaming: null }
  ])
  assert.equal(catalog['a/model'].supportsStreaming, false)
  assert.equal(catalog['b/model'].supportsStreaming, true)
  assert.equal(catalog['a/model-v2'].supportsStreaming, true)
  assert.equal(catalog.unknown.supportsStreaming, true)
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

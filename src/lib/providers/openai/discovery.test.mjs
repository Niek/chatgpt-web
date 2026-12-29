import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchModelList, fetchProviderJson } from './discovery.ts'
import { getProvider } from './providers.ts'

const { id: provider, apiBase, endpoints } = getProvider('voight')
const connection = { provider, apiBase, apiKey: 'test-only' }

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

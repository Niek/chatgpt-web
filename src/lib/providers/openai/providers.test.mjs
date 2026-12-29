import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  getProvider,
  getProviderHeaders,
  inferProviderId,
  isProviderConfigured,
  joinApiUrl,
  providerRequiresApiKey,
  providers
} from './providers.ts'

test('Atlas Cloud is inferred only from its exact API hostname', () => {
  assert.equal(inferProviderId('https://api.atlascloud.ai'), 'atlascloud')
  assert.equal(inferProviderId('https://API.ATLASCLOUD.AI/v1/'), 'atlascloud')
  assert.equal(inferProviderId('https://proxy.example/api.atlascloud.ai/v1'), 'custom')
  assert.equal(inferProviderId('https://api.atlascloud.ai.example/v1'), 'custom')
  assert.equal(inferProviderId('/api.atlascloud.ai/v1'), 'custom')
})

test('Voight is inferred only from its exact Gateway hostname', () => {
  assert.equal(inferProviderId('https://gateway.voight.xyz'), 'voight')
  assert.equal(inferProviderId('https://GATEWAY.VOIGHT.XYZ/v1/'), 'voight')
  assert.equal(inferProviderId('https://proxy.example/gateway.voight.xyz/v1'), 'custom')
  assert.equal(inferProviderId('https://gateway.voight.xyz.example/v1'), 'custom')
})

test('a custom endpoint with a base URL is usable without an API key', () => {
  assert.equal(providerRequiresApiKey('custom'), false)
  assert.equal(isProviderConfigured('custom', 'http://localhost:8000/v1', ''), true)
  assert.equal(isProviderConfigured('custom', 'http://localhost:8000/v1', 'secret'), true)
  assert.equal(isProviderConfigured('custom', '  ', ''), false)
  assert.equal(isProviderConfigured('custom', '', 'secret'), false)
})

test('hosted providers still require an API key', () => {
  for (const { id, apiBase } of providers.filter((provider) => provider.id !== 'custom')) {
    assert.equal(providerRequiresApiKey(id), true, id)
    assert.equal(isProviderConfigured(id, apiBase, ''), false, id)
    assert.equal(isProviderConfigured(id, apiBase, '   '), false, id)
    assert.equal(isProviderConfigured(id, apiBase, 'sk-test'), true, id)
  }
})

test('no auth headers are sent without a key', () => {
  assert.deepEqual(getProviderHeaders('custom', ''), { 'Content-Type': 'application/json' })
  const anthropic = getProviderHeaders('anthropic', '')
  assert.equal(anthropic.Authorization, undefined)
  assert.equal(anthropic['x-api-key'], undefined)
})

test('auth headers are sent when a key is set', () => {
  assert.equal(getProviderHeaders('custom', 'secret').Authorization, 'Bearer secret')
  const anthropic = getProviderHeaders('anthropic', 'secret')
  assert.equal(anthropic.Authorization, 'Bearer secret')
  assert.equal(anthropic['x-api-key'], 'secret')
})

test('provider inference ignores hostnames in proxy paths, queries and lookalike hosts', () => {
  assert.equal(inferProviderId(''), 'openai')
  for (const { id, apiBase } of providers.filter((provider) => provider.apiBase)) {
    const { hostname } = new URL(apiBase)
    assert.equal(inferProviderId(apiBase.toUpperCase() + '/'), id)
    assert.equal(inferProviderId(`https://proxy.example/${hostname}/v1`), 'custom')
    assert.equal(inferProviderId(`https://proxy.example/?from=${hostname}`), 'custom')
    assert.equal(inferProviderId(`https://${hostname}.example/v1`), 'custom')
  }
})

test('Xindu uses authenticated model discovery and a single v1 path for chat', () => {
  const { id, apiBase, apiKeyUrl, endpoints } = getProvider('xindu')
  assert.equal(id, 'xindu')
  assert.equal(apiKeyUrl, 'https://xindu.xyz')
  assert.equal(isProviderConfigured(id, apiBase, ''), false)
  assert.equal(getProviderHeaders(id, 'test-only').Authorization, 'Bearer test-only')
  assert.equal(joinApiUrl(apiBase, endpoints.models), 'https://xindu.xyz/v1/models')
  assert.equal(joinApiUrl(apiBase, endpoints.completions), 'https://xindu.xyz/v1/chat/completions')
})

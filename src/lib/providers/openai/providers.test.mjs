import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  apiKeyForProvider,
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

test('BF16.ai is inferred only from its exact API hostname', () => {
  assert.equal(inferProviderId('https://api.bf16.ai'), 'bf16')
  assert.equal(inferProviderId('https://API.BF16.AI/v1/'), 'bf16')
  assert.equal(inferProviderId('https://proxy.example/api.bf16.ai/v1'), 'custom')
  assert.equal(inferProviderId('https://api.bf16.ai.example/v1'), 'custom')
  assert.equal(inferProviderId('/api.bf16.ai/v1'), 'custom')
})

test('Xindu uses its own key and one v1 prefix for discovery and chat', () => {
  const { id, apiBase, apiKeyUrl, endpoints } = getProvider('xindu')
  assert.equal(id, 'xindu')
  assert.equal(apiKeyUrl, 'https://xindu.xyz')
  assert.equal(inferProviderId('https://XINDU.xyz/v1/'), id)
  assert.equal(inferProviderId('https://proxy.example/xindu.xyz/v1'), 'custom')
  assert.equal(inferProviderId('https://xindu.xyz.example/v1'), 'custom')
  assert.equal(apiKeyForProvider({ provider: 'openai', apiBase, apiKey: 'other' }, id, apiBase), '')
  assert.equal(getProviderHeaders(id, 'test-only').Authorization, 'Bearer test-only')
  assert.equal(joinApiUrl(apiBase, endpoints.models), 'https://xindu.xyz/v1/models')
  assert.equal(joinApiUrl(apiBase, endpoints.completions), 'https://xindu.xyz/v1/chat/completions')
})

test('a saved key is scoped to both the provider and its configured base', () => {
  const apiBase = 'https://api.openai.com'
  const saved = { provider: 'openai', apiBase, apiKey: 'secret' }
  assert.equal(apiKeyForProvider(saved, 'openai', apiBase), 'secret')
  assert.equal(apiKeyForProvider(saved, 'bf16', 'https://api.bf16.ai'), '')
  assert.equal(apiKeyForProvider(saved, 'custom', apiBase), '')
  const proxy = { ...saved, apiBase: 'https://proxy.example' }
  assert.equal(apiKeyForProvider(proxy, 'openai', apiBase), '')
})

test('custom keys stay with the same normalized base, including its path', () => {
  const saved = { provider: 'custom', apiBase: 'https://example.com/team/', apiKey: 'secret' }
  assert.equal(apiKeyForProvider(saved, 'custom', ' https://example.com/team '), 'secret')
  for (const base of [
    'https://other.example/team',
    'https://example.com/other',
    'http://example.com/team',
    ''
  ]) {
    const key = apiKeyForProvider(saved, 'custom', base)
    assert.equal(key, '')
    assert.equal(getProviderHeaders('custom', key).Authorization, undefined)
  }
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

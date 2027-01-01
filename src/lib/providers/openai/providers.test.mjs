import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  apiKeyForProvider,
  getProviderHeaders,
  inferProviderId,
  isProviderConfigured,
  providerRequiresApiKey,
  providers
} from './providers.ts'

test('Infron is inferred from the exact gateway hostname only', () => {
  assert.equal(inferProviderId('https://llm.onerouter.pro/v1/'), 'infron')
  assert.equal(inferProviderId('https://llm.onerouter.pro.example'), 'custom')
  assert.equal(inferProviderId('https://example.org/llm.onerouter.pro'), 'custom')
})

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

test('Wafer is inferred only from its exact API hostname', () => {
  assert.equal(inferProviderId('https://pass.wafer.ai'), 'wafer')
  assert.equal(inferProviderId('https://PASS.WAFER.AI/v1/'), 'wafer')
  assert.equal(inferProviderId('https://proxy.example/pass.wafer.ai/v1'), 'custom')
  assert.equal(inferProviderId('https://pass.wafer.ai.example/v1'), 'custom')
  assert.equal(inferProviderId('/pass.wafer.ai/v1'), 'custom')
})

test('QuickSilver Pro is inferred only from its exact API hostname', () => {
  assert.equal(inferProviderId('https://api.quicksilverpro.io'), 'quicksilverpro')
  assert.equal(inferProviderId('https://API.QUICKSILVERPRO.IO/v1/'), 'quicksilverpro')
  assert.equal(inferProviderId('https://proxy.example/api.quicksilverpro.io/v1'), 'custom')
  assert.equal(inferProviderId('https://api.quicksilverpro.io.example/v1'), 'custom')
  assert.equal(inferProviderId('/api.quicksilverpro.io/v1'), 'custom')
})

test('AtmoRouter is inferred only from its exact API hostname', () => {
  assert.equal(inferProviderId('https://atmorouter.dev'), 'atmorouter')
  assert.equal(inferProviderId('https://ATMOROUTER.DEV/v1/'), 'atmorouter')
  assert.equal(inferProviderId('https://proxy.example/atmorouter.dev/v1'), 'custom')
  assert.equal(inferProviderId('https://atmorouter.dev.example/v1'), 'custom')
  assert.equal(inferProviderId('/atmorouter.dev/v1'), 'custom')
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

test('Guts Verse is inferred only from its exact API hostname', () => {
  assert.equal(inferProviderId('https://api.gutsverse.com'), 'gutsverse')
  assert.equal(inferProviderId('https://API.GUTSVERSE.COM/v1/'), 'gutsverse')
  assert.equal(inferProviderId('https://proxy.example/api.gutsverse.com/v1'), 'custom')
  assert.equal(inferProviderId('https://api.gutsverse.com.example/v1'), 'custom')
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

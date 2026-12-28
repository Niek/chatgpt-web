import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  getProviderHeaders,
  isProviderConfigured,
  providerRequiresApiKey,
  providers
} from './providers.ts'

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

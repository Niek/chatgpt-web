import assert from 'node:assert/strict'
import { test } from 'node:test'
import { endpointOverrides, parseDockerConfig } from './DockerConfig.ts'

const apiBase = 'https://example.com/api'

test('omitted fields leave existing form defaults intact', () => {
  const empty = parseDockerConfig({})
  assert.equal(empty.provider, undefined)
  assert.equal(empty.apiBase, undefined)
  assert.equal(parseDockerConfig({ provider: 'custom' }).apiBase, undefined)
  assert.equal(parseDockerConfig({ provider: 'openrouter' }).provider, 'openrouter')
})

test('invalid config values are rejected before prefilling the form', () => {
  for (const value of [
    null,
    [],
    'openrouter',
    123,
    false,
    { provider: 'constructor' },
    { provider: null },
    { provider: 'openai', apiBase },
    { apiBase: 123 },
    { apiBase: 'file:///tmp' },
    { apiBase: 'https://user:pass@example.com' },
    { endpoints: { models: '/models' } },
    { apiBase, endpoints: [] },
    { apiBase, endpoints: { typo: '/models' } },
    ...[null, 1, '', 'https://other.example', '//other.example', '/\\other.example'].map(
      (models) => ({ apiBase, endpoints: { models } })
    )
  ])
    assert.throws(() => parseDockerConfig(value))
})

test('endpoint overrides apply only to the same custom API base', () => {
  const endpoints = {
    models: '/models',
    completions: '/chat',
    generations: '/images',
    embeddings: '/embed'
  }
  const config = parseDockerConfig({ apiBase: apiBase + '/', endpoints })
  assert.equal(config.provider, 'custom')
  assert.deepEqual(endpointOverrides(config, 'custom', apiBase), endpoints)
  assert.equal(endpointOverrides(config, 'custom', apiBase + '/other'), undefined)
  assert.equal(endpointOverrides(config, 'openai', apiBase), undefined)
  assert.equal(endpointOverrides(null, 'custom', apiBase), undefined)
})

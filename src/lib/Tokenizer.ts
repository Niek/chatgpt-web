import vocabularyUrl from 'virtual:tokenizer-vocabulary'
import type { GptEncoding } from 'gpt-tokenizer/GptEncoding'

let tokenizer: GptEncoding | undefined

async function loadVocabulary(): Promise<
  typeof import('gpt-tokenizer/bpeRanks/o200k_base').default
> {
  if (import.meta.env.DEV) return (await import('gpt-tokenizer/bpeRanks/o200k_base')).default
  const response = await fetch(vocabularyUrl)
  if (!response.ok || !response.body) throw new Error('Failed to load tokenizer vocabulary')
  const json = response.body.pipeThrough(new DecompressionStream('gzip'))
  return new Response(json).json()
}

export async function loadTokenizer() {
  if (tokenizer) return
  const [{ GptEncoding }, ranks] = await Promise.all([
    import('gpt-tokenizer/GptEncoding'),
    loadVocabulary()
  ])
  tokenizer ??= GptEncoding.getEncodingApi('o200k_base', () => ranks)
}

export function encode(value: string) {
  if (!tokenizer) throw new Error('Tokenizer is not loaded')
  return tokenizer.encode(value)
}

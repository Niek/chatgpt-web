import { createServer } from 'node:http'
import { setTimeout as sleep } from 'node:timers/promises'

const png =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGMoWTUHAANQAbsumGXlAAAAAElFTkSuQmCC'
const svg =
  '<svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect width="320" height="180" rx="24" fill="#74aa9c"/><circle cx="92" cy="90" r="48" fill="#f4d06f"/><text x="160" y="100" fill="#102a2a" font-size="24" font-family="sans-serif">SVG rendered</text></svg>'

function reply(prompt) {
  if (/mock html/i.test(prompt))
    return 'Here is the HTML:\n\n<div><strong>HTML rendered</strong><p>Streaming markup stayed stable.</p></div>'
  if (/mock svg/i.test(prompt)) return 'Here is the SVG:\n\n' + svg
  const lines = Math.min(Number(prompt.match(/\bl(\d+)\b/)?.[1] ?? 0), 100)
  if (lines) return Array.from({ length: lines }, (_, i) => `Mock sentence ${i + 1}.`).join('\n')
  return 'Default mock answer from mocked API'
}

export async function stream(res, model, answer) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
  function chunk(delta, finish_reason = null) {
    const data = { id: 'mock-stream', model, choices: [{ index: 0, finish_reason, delta }] }
    res.write(`data: ${JSON.stringify(data)}\n\n`)
  }
  for (let i = 0; i < answer.length; i += 8) {
    if (res.destroyed) return
    chunk({ content: answer.slice(i, i + 8) })
    await sleep(80)
  }
  if (res.destroyed) return
  chunk({}, 'stop')
  res.end('data: [DONE]\n\n')
}

export function createMockServer() {
  return createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    function json(body, status = 200) {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(body))
    }
    const path = req.url.split('?')[0]
    if (req.method === 'OPTIONS') return res.writeHead(204).end()
    if (req.method === 'GET' && path === '/v1/models') {
      const data = ['gpt-5', 'gpt-4o', 'mock-model'].map((id) => ({
        id,
        object: 'model',
        owned_by: 'mock'
      }))
      return json({ object: 'list', data })
    }
    if (req.method !== 'POST') return json({ error: { message: 'Unknown endpoint' } }, 404)

    let body
    try {
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 1024 * 1024) return json({ error: { message: 'Request too large' } }, 413)
        chunks.push(chunk)
      }
      body = JSON.parse(Buffer.concat(chunks).toString())
    } catch {
      return json({ error: { message: 'Invalid JSON' } }, 400)
    }

    if (path === '/') return json({ message: 'Data received', data: body })
    if (path === '/v1/images' || path === '/v1/images/generations') {
      const count = Math.max(1, Math.min(4, Math.trunc(body?.n) || 1))
      return json({
        created: Math.floor(Date.now() / 1000),
        data: Array(count).fill({ b64_json: png, media_type: 'image/png' }),
        usage: { input_tokens: 1, output_tokens: count, total_tokens: count + 1 }
      })
    }
    if (path !== '/v1/chat/completions')
      return json({ error: { message: 'Unknown endpoint' } }, 404)
    const prompt = Array.isArray(body?.messages) && body.messages.at(-1)?.content
    if (typeof prompt !== 'string')
      return json({ error: { message: 'Expected a text message' } }, 400)
    const delay = Math.min(Number(prompt.match(/\bd(\d+)\b/)?.[1] ?? 0), 60)
    if (delay) await sleep(delay * 1000)
    if (res.destroyed) return
    const model = body.model || 'mock-model'
    const content = reply(prompt)
    if (body.stream) return stream(res, model, content)
    json({
      id: 'mock-chat',
      model,
      choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }]
    })
  })
}

if (import.meta.main) createMockServer().listen(5174, process.argv[2] || '127.0.0.1')

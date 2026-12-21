import test from 'node:test'
import assert from 'node:assert/strict'
import process from 'node:process'
import studyCoach from '../api/study-coach.js'

async function withApiKey(run) {
  const previous = process.env.OPENAI_API_KEY
  process.env.OPENAI_API_KEY = 'test-key'
  try { await run() } finally {
    if (previous === undefined) delete process.env.OPENAI_API_KEY
    else process.env.OPENAI_API_KEY = previous
  }
}

test('rejects requests over 16 KB from Content-Length without reading the stream', async () => {
  await withApiKey(async () => {
    let getReaderCount = 0
    const request = {
      method: 'POST',
      headers: new Headers({ 'content-length': '16001' }),
      body: { getReader() { getReaderCount += 1; throw new Error('The stream should not be read.') } },
    }
    const response = await studyCoach.fetch(request)
    assert.equal(response.status, 413)
    assert.equal(getReaderCount, 0)
  })
})

test('stops and rejects an oversized chunked body before buffering it fully', async () => {
  await withApiKey(async () => {
    let chunksSent = 0
    let cancelled = false
    const body = new ReadableStream({
      pull(controller) {
        if (chunksSent < 4) {
          controller.enqueue(new Uint8Array(8000))
          chunksSent += 1
        } else controller.close()
      },
      cancel() { cancelled = true },
    })
    const request = new Request('http://localhost/api/study-coach', { method: 'POST', body, duplex: 'half' })
    const response = await studyCoach.fetch(request)
    assert.equal(response.status, 413)
    assert.equal(chunksSent, 3)
    assert.equal(cancelled, true)
  })
})

test('keeps valid Study Coach requests working after bounded stream reading', async () => {
  await withApiKey(async () => {
    const previousFetch = globalThis.fetch
    const guide = { explanation: 'Explanation', summary: 'Summary', questions: Array.from({ length: 5 }, (_, index) => ({ question: `Question ${index + 1}`, answer: `Answer ${index + 1}` })) }
    globalThis.fetch = async () => new Response(JSON.stringify({ output: [{ content: [{ type: 'output_text', text: JSON.stringify(guide) }] }] }))
    try {
      const request = new Request('http://localhost/api/study-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject: 'Biology', topic: 'Cells', mastery: 50 }),
      })
      const response = await studyCoach.fetch(request)
      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), { ...guide, source: 'openai' })
    } finally {
      globalThis.fetch = previousFetch
    }
  })
})

test('creates a labeled offline guide when the API key is not configured', async () => {
  const previous = process.env.OPENAI_API_KEY
  const previousFetch = globalThis.fetch
  delete process.env.OPENAI_API_KEY
  globalThis.fetch = async () => { throw new Error('Offline mode must not call a provider.') }
  try {
    const request = new Request('http://localhost/api/study-coach', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject: 'Biology', topic: 'Cell division', difficulty: 'Medium', mastery: 45 }),
    })
    const response = await studyCoach.fetch(request)
    const guide = await response.json()
    assert.equal(response.status, 200)
    assert.equal(guide.source, 'offline')
    assert.match(guide.explanation, /Cell division/)
    assert.match(guide.summary, /Revision checklist/)
    assert.equal(guide.questions.length, 5)
    assert.ok(guide.questions.every(item => item.question && item.answer))
  } finally {
    if (previous === undefined) delete process.env.OPENAI_API_KEY
    else process.env.OPENAI_API_KEY = previous
    globalThis.fetch = previousFetch
  }
})

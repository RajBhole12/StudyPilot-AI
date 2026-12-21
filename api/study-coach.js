import process from 'node:process'

const responseSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    explanation: { type: 'string' },
    summary: { type: 'string' },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: { question: { type: 'string' }, answer: { type: 'string' } },
        required: ['question', 'answer'],
      },
    },
  },
  required: ['explanation', 'summary', 'questions'],
}

const MAX_REQUEST_BODY_BYTES = 16_000

function createOfflineGuide(subject, topic, context) {
  const explanation = `${topic} is a topic in ${subject}. Start by identifying its main purpose, the ideas or steps it depends on, and how those ideas connect. Break the topic into smaller parts, then use a concrete example to explain each part in your own words. ${context.difficulty} difficulty and ${context.mastery}% mastery suggest reviewing the parts that still feel unclear.`
  const summary = `Revision checklist for ${topic}: define the key terms; outline the main ideas or steps in order; connect each idea to an example; recall the explanation without notes; then revisit any part you could not explain clearly.`
  const questions = [
    { question: `What is the main purpose of ${topic}?`, answer: `Describe what ${topic} helps explain or accomplish in ${subject}.` },
    { question: `Name two important ideas or steps involved in ${topic}.`, answer: 'Use the key terms or stages from your class notes and explain how they relate.' },
    { question: `Give an example that shows how ${topic} works.`, answer: `Choose a specific example from ${subject} and connect it to one of the main ideas in ${topic}.` },
    { question: `How does ${topic} connect to another idea in ${subject}?`, answer: `Explain one cause, effect, shared feature, or dependency between ${topic} and the related idea.` },
    { question: `What is one common misunderstanding about ${topic}, and how would you correct it?`, answer: `State the misunderstanding, then use a definition, step, or example to explain the accurate idea.` },
  ]
  return { explanation, summary, questions, source: 'offline' }
}

class RequestBodyTooLargeError extends Error {}

async function readRequestBody(request) {
  if (Number(request.headers.get('content-length') || 0) > MAX_REQUEST_BODY_BYTES) {
    throw new RequestBodyTooLargeError()
  }
  if (!request.body) return ''

  const reader = request.body.getReader()
  const chunks = []
  let totalBytes = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    totalBytes += value.byteLength
    if (totalBytes > MAX_REQUEST_BODY_BYTES) {
      try { await reader.cancel() } catch { /* The request can already be aborting. */ }
      throw new RequestBodyTooLargeError()
    }
    chunks.push(value)
  }

  const bytes = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(bytes)
}

function jsonResponse(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

async function handleStudyCoach(request) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Use POST to generate a study guide.' }, 405)
  }

  const apiKey = process.env.OPENAI_API_KEY

  let body
  try {
    const rawBody = await readRequestBody(request)
    body = JSON.parse(rawBody)
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) return jsonResponse({ error: 'Request is too large.' }, 413)
    return jsonResponse({ error: 'Request body must be valid JSON.' }, 400)
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse({ error: 'Request body must be a JSON object.' }, 400)
  }

  const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 120) : ''
  const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 160) : ''
  if (!subject || !topic) {
    return jsonResponse({ error: 'Choose a subject and topic before generating a study guide.' }, 400)
  }

  const context = {
    difficulty: typeof body.difficulty === 'string' ? body.difficulty.slice(0, 40) : 'Not specified',
    mastery: Number.isFinite(Number(body.mastery)) ? Math.max(0, Math.min(100, Number(body.mastery))) : 0,
    completed: body.completed === true,
    subjectProgress: Number.isFinite(Number(body.subjectProgress)) ? Math.max(0, Math.min(100, Number(body.subjectProgress))) : 0,
    examDate: typeof body.examDate === 'string' ? body.examDate.slice(0, 40) : 'Not set',
  }

  if (!apiKey) return jsonResponse(createOfflineGuide(subject, topic, context))

  try {
    const upstream = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-6-luna',
        instructions: 'You are StudyPilot, a patient study coach for students. Teach the selected topic accurately in beginner-friendly language. Adapt the explanation to the student context. Produce exactly five varied practice questions with concise answers. Return only JSON matching the requested schema.',
        input: JSON.stringify({ subject, topic, studentContext: context }),
        text: { format: { type: 'json_schema', name: 'study_coach_guide', strict: true, schema: responseSchema } },
        max_output_tokens: 1400,
      }),
      signal: AbortSignal.timeout(30_000),
    })

    if (!upstream.ok) {
      if (upstream.status === 401) return jsonResponse({ error: 'OpenAI rejected the configured API key. Check OPENAI_API_KEY in Vercel project settings.' }, 502)
      if (upstream.status === 429) return jsonResponse({ error: 'OpenAI rate limit or usage limit reached. Check your API account and try again later.' }, 429)
      return jsonResponse({ error: 'OpenAI could not generate the study guide right now. Please try again.' }, 502)
    }

    const result = await upstream.json()
    const outputText = result.output?.flatMap(item => item.content || []).find(item => item.type === 'output_text')?.text
    if (!outputText) return jsonResponse({ error: 'The Study Coach returned an empty response. Please try again.' }, 502)

    const guide = JSON.parse(outputText)
    const validQuestions = Array.isArray(guide.questions)
      && guide.questions.length === 5
      && guide.questions.every(item => typeof item.question === 'string' && typeof item.answer === 'string')
    if (typeof guide.explanation !== 'string' || typeof guide.summary !== 'string' || !validQuestions) {
      return jsonResponse({ error: 'The Study Coach returned an incomplete guide. Please try again.' }, 502)
    }
    return jsonResponse({ ...guide, source: 'openai' })
  } catch (error) {
    if (error.name === 'TimeoutError') return jsonResponse({ error: 'The Study Coach took too long to respond. Please try again.' }, 504)
    return jsonResponse({ error: 'Could not reach the OpenAI service. Check the connection and try again.' }, 502)
  }
}

export default {
  fetch: handleStudyCoach,
}

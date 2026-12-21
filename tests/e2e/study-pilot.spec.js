import { expect, test } from '@playwright/test'

const browserErrors = new WeakMap()

const guide = {
  explanation: 'A fraction represents equal parts of a whole. The top number counts the parts we have, and the bottom number counts the equal parts in the whole.',
  summary: 'Remember: numerator = parts you have; denominator = equal parts in the whole.',
  questions: [
    { question: 'What does the denominator tell you?', answer: 'It tells you how many equal parts make up the whole.' },
    { question: 'What does the numerator tell you?', answer: 'It tells you how many parts are being counted.' },
    { question: 'What fraction is one of four equal parts?', answer: 'One fourth, written 1/4.' },
    { question: 'Are 1/2 and 2/4 equal?', answer: 'Yes. They represent the same amount.' },
    { question: 'In 3/5, which number is the denominator?', answer: 'Five is the denominator.' },
  ],
}

test.beforeEach(async ({ page }) => {
  const errors = []
  browserErrors.set(page, errors)
  page.on('pageerror', error => errors.push(`Uncaught page error: ${error.message}`))
  page.on('console', message => {
    const isExpectedMockError = message.text().includes('status of 429')
      && message.location().url.endsWith('/api/study-coach')
    if (message.type() === 'error' && !isExpectedMockError) errors.push(`Console error: ${message.text()} (${message.location().url})`)
  })
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ status: 200, contentType: 'text/css', body: '' }))
  await page.addInitScript(() => localStorage.clear())
})

test.afterEach(async ({ page }) => {
  expect(browserErrors.get(page), 'browser console and page errors').toEqual([])
})

async function openCoach(page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Study Coach' }).click()
  await expect(page.getByRole('heading', { name: 'AI Study Coach' })).toBeVisible()
}

test('selects a subject and topic and displays the complete generated guide', async ({ page }) => {
  let requestBody
  await page.route('**/api/study-coach', async route => {
    requestBody = route.request().postDataJSON()
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(guide) })
  })
  await openCoach(page)

  await page.locator('.coach-fields select').nth(0).selectOption({ label: 'Computer Security' })
  await page.locator('.coach-fields select').nth(1).selectOption({ label: 'Cryptography Fundamentals' })
  await page.getByRole('button', { name: 'Generate study guide' }).click()

  await expect(page.getByText(guide.explanation)).toBeVisible()
  await expect(page.getByText(guide.summary)).toBeVisible()
  await expect(page.locator('.coach-question')).toHaveCount(5)
  await expect(page.getByRole('heading', { name: /What does the denominator tell you/ })).toBeVisible()
  const guideContext = page.locator('.coach-section-heading p').first()
  await expect(guideContext).toContainText('Computer Security')
  await expect(guideContext).toContainText('65% mastery')
  expect(requestBody).toMatchObject({ subject: 'Computer Security', topic: 'Cryptography Fundamentals', mastery: 65 })

  const firstQuestion = page.locator('.coach-question').first()
  await firstQuestion.locator('summary').click()
  await expect(firstQuestion.getByText(guide.questions[0].answer)).toBeVisible()
})

test('shows the loading state until the mocked API response arrives', async ({ page }) => {
  let releaseResponse
  const responseGate = new Promise(resolve => { releaseResponse = resolve })
  await page.route('**/api/study-coach', async route => {
    await responseGate
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(guide) })
  })
  await openCoach(page)

  await page.getByRole('button', { name: 'Generate study guide' }).click()
  try {
    await expect(page.getByRole('status')).toContainText('Building your study guide')
  } finally {
    releaseResponse()
  }
  await expect(page.getByText(guide.explanation)).toBeVisible()
})

test('labels an offline generated guide clearly', async ({ page }) => {
  await page.route('**/api/study-coach', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ...guide, source: 'offline' }),
  }))
  await openCoach(page)
  await page.getByRole('button', { name: 'Generate study guide' }).click()
  await expect(page.getByText('Offline guide · not AI-generated')).toBeVisible()
  await expect(page.getByText(guide.explanation)).toBeVisible()
})

test('shows the API error state without losing the coach screen', async ({ page }) => {
  await page.route('**/api/study-coach', route => route.fulfill({
    status: 429,
    contentType: 'application/json',
    body: JSON.stringify({ error: 'OpenAI rate limit or usage limit reached. Check your API account and try again later.' }),
  }))
  await openCoach(page)
  await page.getByRole('button', { name: 'Generate study guide' }).click()

  await expect(page.getByRole('alert')).toContainText('OpenAI rate limit or usage limit reached')
  await expect(page.getByRole('heading', { name: 'AI Study Coach' })).toBeVisible()
})

test('generates a study plan, completes a session, and saves updated mastery and actual time', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Study planner', exact: true }).click()
  await page.getByRole('button', { name: 'Generate plan' }).click()
  const session = page.locator('.planner-session').first()
  await expect(session).toBeVisible()
  const topicName = await session.locator('h4').innerText()
  const subjectName = await session.locator('.planner-subject').innerText()

  await session.getByRole('button', { name: 'Start' }).click()
  await expect(session).toContainText('In progress')
  await session.getByRole('button', { name: 'Complete' }).click()
  const completionDialog = page.getByRole('dialog', { name: 'How did your study go?' })
  await completionDialog.getByLabel(/Mastery after this session/).evaluate(slider => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(slider, '88')
    slider.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await completionDialog.getByLabel('Actual study time (minutes)').fill('18')
  await completionDialog.getByLabel('Mark this topic as completed').check()
  await completionDialog.getByRole('button', { name: 'Save session' }).click()

  await expect(session).toContainText('Completed')
  await expect(session).toContainText('18 min actual')
  await page.getByRole('button', { name: 'My subjects', exact: true }).click()
  const subjectCard = page.locator('.subject-card').filter({ has: page.getByRole('heading', { name: subjectName }) })
  await subjectCard.getByRole('button', { name: 'View topics' }).click()
  const topicRow = page.locator('.topic-row').filter({ hasText: topicName })
  await expect(topicRow).toContainText('88% mastery')
  await expect(topicRow).toContainText('Complete')

  const savedSubjects = await page.evaluate(() => JSON.parse(localStorage.getItem('studypilot.subjects.v1')))
  const savedSessions = await page.evaluate(() => JSON.parse(localStorage.getItem('studypilot.sessions.v1')))
  const savedSubject = savedSubjects.find(subject => subject.name === subjectName)
  expect(savedSubject.topics.find(topic => topic.name === topicName)).toMatchObject({ mastery: 88, done: true })
  expect(savedSessions.find(item => item.status === 'completed')).toMatchObject({ actualDuration: 18, duration: expect.any(Number) })
})

test('builds an exam rescue plan from an upcoming subject and displays capacity and priority topics', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('studypilot.subjects.v1', JSON.stringify([{ id: 1, name: 'Artificial Intelligence', color: 'indigo', exam: '2099-12-31', progress: 71, topics: [{ name: 'Search Algorithms', difficulty: 'Medium', duration: 35, mastery: 71, done: false }, { name: 'Knowledge Representation', difficulty: 'Hard', duration: 50, mastery: 62, done: false }, { name: 'Machine Learning Basics', difficulty: 'Medium', duration: 40, mastery: 80, done: true }] }])))
  await page.goto('/')
  await page.getByRole('button', { name: 'Study planner', exact: true }).click()
  await page.getByLabel('Exam to rescue').selectOption('1')
  await page.getByRole('button', { name: 'Build recovery plan' }).click()
  const results = page.locator('.rescue-results')
  await expect(results).toBeVisible()
  await expect(results).toContainText('DAYS REMAINING')
  await expect(results).toContainText('AVAILABLE STUDY TIME')
  await expect(results).toContainText('ESTIMATED TIME NEEDED')
  await expect(results.getByRole('heading', { name: 'Highest-priority topics' })).toBeVisible()
  await expect(results.getByText('Knowledge Representation')).toBeVisible()
  await expect(page.locator('.planner-session')).toHaveCount(2)
  const completedTopic = await page.locator('.planner-session').first().locator('h4').innerText()
  await page.locator('.planner-session').first().getByRole('button', { name: 'Start' }).click()
  await page.locator('.planner-session').first().getByRole('button', { name: 'Complete' }).click()
  const completionDialog = page.getByRole('dialog', { name: 'How did your study go?' })
  await completionDialog.getByLabel(/Mastery after this session/).evaluate(slider => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(slider, '90')
    slider.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await completionDialog.getByLabel('Mark this topic as completed').check()
  await completionDialog.getByRole('button', { name: 'Save session' }).click()
  await page.locator('.planner-session').nth(1).getByRole('button', { name: 'Skip' }).click()
  await page.getByRole('button', { name: 'Build recovery plan' }).click()
  await expect(page.locator('.planner-session')).toHaveCount(1)
  await expect(page.locator('.planner-session').first()).not.toContainText(completedTopic)
  await expect(page.locator('.planner-session').first()).toContainText('Unfinished session carried forward')
  const savedSessions = await page.evaluate(() => JSON.parse(localStorage.getItem('studypilot.sessions.v1')))
  expect(savedSessions.filter(item => item.status === 'completed')).toHaveLength(1)
})

test('reloads only the current plan and keeps skipped regeneration history out of planned minutes', async ({ page }) => {
  await page.addInitScript(() => {
    const subject = { id: 1, name: 'Biology', color: 'blue', exam: 'Not set', progress: 0, topics: [
      { name: 'Cell Structure', difficulty: 'Medium', duration: 30, mastery: 40, done: false },
      { name: 'Cell Division', difficulty: 'Easy', duration: 30, mastery: 50, done: false },
    ] }
    const history = Array.from({ length: 40 }, (_, index) => ({
      id: `old-${index}`, subjectId: 1, topicIndex: index % 2, duration: 30,
      status: 'skipped', skippedAt: '2026-12-20T12:00:00.000Z',
    }))
    history.push(
      { id: 'done', subjectId: 1, topicIndex: 0, duration: 30, actualDuration: 25, status: 'completed' },
      { id: 'current-1', subjectId: 1, topicIndex: 0, duration: 30, priority: 'Medium', reasons: ['Not studied yet'], status: 'planned' },
      { id: 'current-2', subjectId: 1, topicIndex: 1, duration: 30, priority: 'Medium', reasons: ['Not studied yet'], status: 'planned' },
    )
    localStorage.setItem('studypilot.subjects.v1', JSON.stringify([subject]))
    localStorage.setItem('studypilot.sessions.v1', JSON.stringify(history))
    localStorage.setItem('studypilot.settings.v1', JSON.stringify({ studentName: '', course: '', dailyStudyGoalMinutes: 90 }))
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Study planner', exact: true }).click()
  await expect(page.locator('.planner-session')).toHaveCount(2)
  await expect(page.locator('.planner-session').first()).toContainText('No completed study session')
  await expect(page.locator('.planner-session').first()).not.toContainText('Not studied yet')
  await expect(page.locator('.planner-summary')).toContainText('PLANNED60 min')
  await expect(page.locator('.planner-summary')).toContainText('COMPLETED SESSIONS1')

  await page.getByLabel('Available time').selectOption('60')
  await page.getByRole('button', { name: 'Generate plan' }).click()
  await expect(page.locator('.planner-session')).toHaveCount(2)
  await expect(page.locator('.planner-summary')).toContainText('PLANNED60 min')
  const visibleTopics = await page.locator('.planner-session h4').allTextContents()
  expect(new Set(visibleTopics).size).toBe(visibleTopics.length)
  const savedHistory = await page.evaluate(() => JSON.parse(localStorage.getItem('studypilot.sessions.v1')))
  expect(savedHistory.filter(item => item.status === 'completed')).toHaveLength(1)
  expect(savedHistory.filter(item => item.id.startsWith('old-'))).toHaveLength(40)
})

test('handles exams today and tomorrow and omits missing or past exams', async ({ page }) => {
  await page.addInitScript(() => {
    const dateString = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    const today = new Date()
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)
    const doneTopic = [{ name: 'Completed topic', difficulty: 'Easy', duration: 30, mastery: 90, done: true }]
    localStorage.setItem('studypilot.subjects.v1', JSON.stringify([
      { id: 1, name: 'Past Exam', color: 'blue', exam: '2000-01-01', topics: doneTopic },
      { id: 2, name: 'No Exam Date', color: 'blue', exam: 'Not set', topics: doneTopic },
      { id: 3, name: 'Exam Today', color: 'blue', exam: dateString(today), topics: doneTopic },
      { id: 4, name: 'Exam Tomorrow', color: 'blue', exam: dateString(tomorrow), topics: doneTopic },
    ]))
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Study planner', exact: true }).click()
  const examSelect = page.getByLabel('Exam to rescue')
  await expect(examSelect.locator('option')).toHaveCount(3)
  await examSelect.selectOption('3')
  await page.getByRole('button', { name: 'Build recovery plan' }).click()
  const results = page.locator('.rescue-results')
  await expect(results).toContainText('DAYS REMAINING0')
  await expect(results).toContainText('AVAILABLE STUDY TIME0 min')
  await expect(results).toContainText('No weak or unfinished topics need a recovery session.')
  await examSelect.selectOption('4')
  await page.getByRole('button', { name: 'Build recovery plan' }).click()
  await expect(results).toContainText('DAYS REMAINING1')
  await expect(results).toContainText('AVAILABLE STUDY TIME120 min')
})

test('counts only today and future exams while keeping past exam dates on subject cards', async ({ page }) => {
  await page.addInitScript(() => {
    const dateString = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    const today = new Date()
    today.setHours(12, 0, 0, 0)
    const offset = days => { const date = new Date(today); date.setDate(date.getDate() + days); return dateString(date) }
    const topics = []
    localStorage.setItem('studypilot.subjects.v1', JSON.stringify([
      { id: 1, name: 'Past exam', color: 'blue', exam: offset(-1), progress: 0, topics },
      { id: 2, name: 'Exam today', color: 'indigo', exam: offset(0), progress: 0, topics },
      { id: 3, name: 'Future exam', color: 'purple', exam: offset(2), progress: 0, topics },
      { id: 4, name: 'No exam', color: 'blue', exam: 'Not set', progress: 0, topics },
    ]))
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'My subjects', exact: true }).click()
  const summary = page.locator('.subjects-summary')
  await expect(summary.locator('div').filter({ hasText: 'UPCOMING EXAMS' })).toContainText('2')
  await expect(page.locator('.subject-card').filter({ hasText: 'Past exam' }).locator('.exam-pill')).not.toContainText('Not set')
  await expect(page.locator('.subject-card').filter({ hasText: 'Past exam' }).locator('.exam-pill')).not.toBeEmpty()
  await expect(page.locator('.subject-card')).toHaveCount(4)
})

test('shows explainable performance metrics and a next-study reason from saved progress', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('studypilot.subjects.v1', JSON.stringify([{ id: 1, name: 'Biology', color: 'blue', exam: 'Not set', topics: [
      { name: 'Cell Structure', difficulty: 'Medium', duration: 30, mastery: 40, done: false },
      { name: 'Genetics', difficulty: 'Easy', duration: 25, mastery: 50, done: true },
    ] }]))
    localStorage.setItem('studypilot.sessions.v1', JSON.stringify([
      { id: 'c1', subjectId: 1, topicIndex: 0, status: 'completed', duration: 30, actualDuration: 25 },
      { id: 's1', subjectId: 1, topicIndex: 1, status: 'skipped', duration: 10 },
      { id: 'p1', subjectId: 1, topicIndex: 0, status: 'planned', duration: 15 },
    ]))
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Progress', exact: true }).click()
  const intelligence = page.locator('.performance-panel')
  await expect(page.locator('.progress-stat').filter({ hasText: 'Average mastery' })).toContainText('45%')
  await expect(intelligence).toContainText('50% completion')
  await expect(intelligence).toContainText('30 min planned · 25 min actual')
  await expect(intelligence).toContainText('15 min more in active sessions')
  await expect(intelligence).toContainText('Biology')
  await expect(intelligence).toContainText('Cell Structure')
  await expect(intelligence).toContainText('40% mastery leaves room to improve')
  const completedLowMastery = page.locator('.attention-item').filter({ hasText: 'Genetics' })
  await expect(completedLowMastery).not.toContainText('Not studied yet')
  await expect(page.locator('.attention-count')).toHaveText('2')
  const nextRecommendationPrecedesMetrics = await intelligence.evaluate(panel => Boolean(panel.querySelector('.performance-next').compareDocumentPosition(panel.querySelector('.performance-metrics')) & Node.DOCUMENT_POSITION_FOLLOWING))
  expect(nextRecommendationPrecedesMetrics).toBe(true)
  await expect(intelligence).not.toContainText('Overall learning progress')
})

test('shows useful empty states for a new student with no subjects or sessions', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('studypilot.subjects.v1', '[]')
    localStorage.setItem('studypilot.sessions.v1', '[]')
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Progress', exact: true }).click()
  const intelligence = page.locator('.performance-panel')
  await expect(page.getByLabel('Overall study statistics')).toContainText('Add topics to begin')
  await expect(intelligence).toContainText('Not enough sessions yet')
  await expect(intelligence).toContainText('Add a subject and topics to see areas needing attention')
  await expect(intelligence).toContainText('Add a subject and topic to get a next-study recommendation')
})

test('shows the current date, explains unavailable rescue planning, and labels mobile navigation', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('studypilot.subjects.v1', JSON.stringify([{ id: 1, name: 'Biology', color: 'blue', exam: 'Not set', topics: [] }])))
  await page.goto('/')
  const expectedDate = await page.evaluate(() => new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))
  await expect(page.locator('.today-date')).toHaveText(expectedDate)
  await page.getByRole('button', { name: 'Study planner', exact: true }).click()
  await expect(page.locator('.rescue-empty')).toContainText('Rescue planning needs an upcoming exam date')
  await page.locator('.rescue-empty').getByRole('button', { name: 'Go to My Subjects' }).click()
  await expect(page.getByRole('heading', { name: 'My subjects' })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  const mobilePlanner = page.getByRole('button', { name: 'Study planner', exact: true })
  await expect(mobilePlanner).toHaveAttribute('title', 'Study planner')
  await expect(mobilePlanner.locator('span')).toBeVisible()
})

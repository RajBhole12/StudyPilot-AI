import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateRecoveryCapacity, daysUntilExam, generateRecoveryPlan, getUpcomingExamSubjects, recommendTopics } from '../src/planner.js'

const today = new Date('2026-12-20T12:00:00')

test('counts calendar days to an exam and handles invalid or past dates', () => {
  assert.equal(daysUntilExam('2026-12-22', today), 2)
  assert.equal(daysUntilExam('2026-12-20', today), 0)
  assert.equal(daysUntilExam('2026-12-19', today), -1)
  assert.equal(daysUntilExam('Not set', today), null)
  assert.equal(daysUntilExam('not-a-date', today), null)
  assert.equal(daysUntilExam('2026-02-30', today), null)
  const subjects = [
    { name: 'Past', exam: '2026-12-19' },
    { name: 'Today', exam: '2026-12-20' },
    { name: 'Future', exam: '2026-12-22' },
    { name: 'Unset', exam: 'Not set' },
  ]
  assert.deepEqual(getUpcomingExamSubjects(subjects, today).map(subject => subject.name), ['Today', 'Future'])
})

test('calculates capacity from today available time and future daily goals', () => {
  assert.deepEqual(calculateRecoveryCapacity('2026-12-22', 90, 30, today), { daysRemaining: 2, availableMinutes: 120 })
  assert.deepEqual(calculateRecoveryCapacity('2026-12-20', 90, 120, today), { daysRemaining: 0, availableMinutes: 0 })
  assert.deepEqual(calculateRecoveryCapacity('2026-12-21', 90, 30, today), { daysRemaining: 1, availableMinutes: 30 })
  assert.deepEqual(calculateRecoveryCapacity('2026-12-19', 90, 30, today), { daysRemaining: -1, availableMinutes: 0 })
})

test('ranks weak, unfinished, difficult, and recently skipped topics using existing scores', () => {
  const topics = recommendTopics([{ id: 1, name: 'Biology', exam: '2026-12-22', topics: [
    { name: 'Strong', mastery: 95, done: true, duration: 30 },
    { name: 'Weak', mastery: 20, difficulty: 'Hard', duration: 40, lastSkippedAt: '2026-12-19T12:00:00' },
    { name: 'Unfinished', mastery: 70, done: false, duration: 25 },
  ] }], today)
  assert.equal(topics[0].name, 'Weak')
  assert.ok(topics.findIndex(topic => topic.name === 'Unfinished') < topics.findIndex(topic => topic.name === 'Strong'))
})

test('recently skipped topics gain priority with a visible reason', () => {
  const topics = recommendTopics([{ id: 1, exam: '2026-12-22', topics: [
    { name: 'Skipped', mastery: 70, done: false, lastSkippedAt: '2026-12-20T12:00:00' },
    { name: 'Fresh', mastery: 70, done: false },
  ] }], today)
  assert.equal(topics[0].name, 'Skipped')
  assert.ok(topics[0].reasons.includes('Previously skipped; bring it forward'))
  assert.ok(!topics[0].reasons.includes('No completed study session'))
  assert.ok(topics.find(topic => topic.name === 'Fresh').reasons.includes('No completed study session'))
})

test('recovery plan estimates all weak or unfinished work and reports what does not fit', () => {
  const subject = { id: 1 }
  const topics = [
    { subjectId: 1, topicIndex: 0, name: 'A', mastery: 20, done: false, duration: 40 },
    { subjectId: 1, topicIndex: 1, name: 'B', mastery: 80, done: false, duration: 30 },
    { subjectId: 1, topicIndex: 2, name: 'C', mastery: 95, done: true, duration: 20 },
  ]
  const result = generateRecoveryPlan(subject, topics, 50)
  assert.equal(result.requiredMinutes, 70)
  assert.equal(result.sessions.length, 1)
  assert.equal(result.notIncluded.length, 1)
  assert.equal(result.insufficientTime, true)
})

test('does not schedule completed topics with adequate mastery', () => {
  const result = generateRecoveryPlan({ id: 1 }, [
    { subjectId: 1, topicIndex: 0, name: 'Done', mastery: 85, done: true, duration: 40 },
    { subjectId: 1, topicIndex: 1, name: 'Done but weak', mastery: 55, done: true, duration: 30 },
  ], 60)
  assert.equal(result.requiredMinutes, 30)
  assert.deepEqual(result.sessions.map(topic => topic.name), ['Done but weak'])
  assert.equal(result.notIncluded.length, 0)
})

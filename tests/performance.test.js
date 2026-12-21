import test from 'node:test'
import assert from 'node:assert/strict'
import { buildPerformanceIntelligence, getTopicAttentionReasons } from '../src/performance.js'

test('does not mark completed topics as unstudied while retaining genuine low-mastery attention', () => {
  const today = new Date('2026-12-20T12:00:00')
  assert.deepEqual(getTopicAttentionReasons({ done: true, mastery: 90, difficulty: 'Easy' }, today), [])
  assert.deepEqual(getTopicAttentionReasons({ done: true, mastery: 40, difficulty: 'Easy' }, today), ['Low mastery'])
  assert.deepEqual(getTopicAttentionReasons({ done: false, mastery: 70, difficulty: 'Easy' }, today), ['No completed study session'])
})

test('summarizes mastery, session consistency, planned and actual time, attention, and next topic', () => {
  const result = buildPerformanceIntelligence({
    allTopics: [{ mastery: 40, done: false }, { mastery: 50, done: true }],
    subjectsProgress: [{ id: 1, name: 'Biology', mastery: 45, topicCount: 2 }],
    sessionHistory: [
      { status: 'completed', duration: 30, actualDuration: 25 },
      { status: 'completed', duration: 20, actualDuration: 25 },
      { status: 'skipped', duration: 10 },
      { status: 'planned', duration: 15 },
    ],
    attentionTopics: [{ name: 'Weak topic' }],
    recommendations: [{ name: 'Weak topic', subjectName: 'Biology', mastery: 40, done: false, reasons: ['40% mastery leaves room to improve'] }],
  })
  assert.equal(result.averageMastery, 45)
  assert.equal(result.completedTopicCount, 1)
  assert.equal(result.consistencyPercent, 67)
  assert.equal(result.completedPlannedMinutes, 50)
  assert.equal(result.completedActualMinutes, 50)
  assert.equal(result.activePlannedMinutes, 15)
  assert.deepEqual(result.attentionSubjects.map(subject => subject.name), ['Biology'])
  assert.equal(result.nextTopic.name, 'Weak topic')
  assert.equal(result.nextReason, '40% mastery leaves room to improve')
})

test('returns clear empty-state values when there are no topics or sessions', () => {
  const result = buildPerformanceIntelligence({})
  assert.equal(result.averageMastery, null)
  assert.equal(result.consistencyPercent, null)
  assert.equal(result.topicCount, 0)
  assert.equal(result.completedSessionCount, 0)
  assert.equal(result.activeSessionCount, 0)
  assert.equal(result.nextTopic, null)
  assert.deepEqual(result.attentionSubjects, [])
})

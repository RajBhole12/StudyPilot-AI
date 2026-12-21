export function getTopicAttentionReasons(topic, today = new Date()) {
  const lastStudied = topic.lastStudiedAt ? new Date(topic.lastStudiedAt) : null
  const daysSinceStudy = lastStudied && !Number.isNaN(lastStudied.getTime())
    ? Math.floor((today - lastStudied) / 86400000)
    : null
  const reasons = []
  if ((Number(topic.mastery) || 0) < 60) reasons.push('Low mastery')
  if (topic.difficulty === 'Hard') reasons.push('Hard topic')
  if (daysSinceStudy === null && !topic.done) reasons.push('No completed study session')
  else if (daysSinceStudy !== null && daysSinceStudy >= 14) reasons.push(`Not studied in ${daysSinceStudy} days`)
  return reasons
}

export function buildPerformanceIntelligence({ allTopics = [], subjectsProgress = [], sessionHistory = [], attentionTopics = [], recommendations = [] }) {
  const completedSessions = sessionHistory.filter(session => session.status === 'completed')
  const skippedSessions = sessionHistory.filter(session => session.status === 'skipped')
  const activeSessions = sessionHistory.filter(session => ['planned', 'in progress'].includes(session.status))
  const decidedSessions = completedSessions.length + skippedSessions.length
  const averageMastery = allTopics.length
    ? Math.round(allTopics.reduce((total, topic) => total + (Number(topic.mastery) || 0), 0) / allTopics.length)
    : null
  const completedPlannedMinutes = completedSessions.reduce((total, session) => total + Math.max(0, Number(session.duration) || 0), 0)
  const completedActualMinutes = completedSessions.reduce((total, session) => total + Math.max(0, Number(session.actualDuration) || 0), 0)
  const activePlannedMinutes = activeSessions.reduce((total, session) => total + Math.max(0, Number(session.duration) || 0), 0)
  const nextTopic = recommendations.find(topic => !topic.done || Number(topic.mastery || 0) < 60) || null

  return {
    averageMastery,
    topicCount: allTopics.length,
    completedTopicCount: allTopics.filter(topic => topic.done).length,
    consistencyPercent: decidedSessions ? Math.round(completedSessions.length / decidedSessions * 100) : null,
    completedSessionCount: completedSessions.length,
    skippedSessionCount: skippedSessions.length,
    activeSessionCount: activeSessions.length,
    completedPlannedMinutes,
    completedActualMinutes,
    activePlannedMinutes,
    attentionTopics,
    attentionSubjects: subjectsProgress.filter(subject => subject.topicCount > 0 && subject.mastery < 60),
    nextTopic,
    nextReason: nextTopic?.reasons?.[0] || (nextTopic ? 'Highest-ranked topic in your current planner recommendations.' : null),
  }
}

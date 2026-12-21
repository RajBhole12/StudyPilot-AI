// Small, rule-based helpers for choosing topics and fitting them into a study block.

function daysUntil(date, today) {
  if (!date || date === 'Not set') return null
  const exam = new Date(`${date}T00:00:00`)
  if (Number.isNaN(exam.getTime())) return null
  return Math.ceil((exam - today) / 86400000)
}

export function daysUntilExam(date, today = new Date()) {
  if (!date || date === 'Not set') return null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) return null
  const exam = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  if (exam.getFullYear() !== Number(match[1]) || exam.getMonth() !== Number(match[2]) - 1 || exam.getDate() !== Number(match[3])) return null
  const current = new Date(today)
  if (Number.isNaN(exam.getTime()) || Number.isNaN(current.getTime())) return null
  exam.setHours(0, 0, 0, 0)
  current.setHours(0, 0, 0, 0)
  return Math.round((Date.UTC(exam.getFullYear(), exam.getMonth(), exam.getDate()) - Date.UTC(current.getFullYear(), current.getMonth(), current.getDate())) / 86400000)
}

export function getUpcomingExamSubjects(subjects, today = new Date()) {
  return subjects.filter(subject => {
    const daysRemaining = daysUntilExam(subject.exam, today)
    return daysRemaining !== null && daysRemaining >= 0
  })
}

export function calculateRecoveryCapacity(examDate, dailyGoalMinutes, todayAvailableMinutes, today = new Date()) {
  const daysRemaining = daysUntilExam(examDate, today)
  if (daysRemaining === null || daysRemaining <= 0) return { daysRemaining, availableMinutes: 0 }
  const goal = Math.max(0, Number(dailyGoalMinutes) || 0)
  const todayMinutes = Math.min(goal, Math.max(0, Number(todayAvailableMinutes) || 0))
  return { daysRemaining, availableMinutes: todayMinutes + (daysRemaining - 1) * goal }
}

export function generateRecoveryPlan(subject, recommendations, availableMinutes) {
  const topics = recommendations.filter(topic => topic.subjectId === subject.id && (!topic.done || Number(topic.mastery || 0) < 60))
  const requiredMinutes = topics.reduce((total, topic) => total + Math.max(5, Number(topic.duration) || 30), 0)
  const plan = generateStudyPlan(topics, availableMinutes)
  return { ...plan, topics, requiredMinutes, insufficientTime: requiredMinutes > Math.max(0, Number(availableMinutes) || 0) }
}

function daysSince(date, today) {
  if (!date) return null
  const studied = new Date(date)
  if (Number.isNaN(studied.getTime())) return null
  return Math.max(0, Math.floor((today - studied) / 86400000))
}

export function recommendTopics(subjects, today = new Date()) {
  return subjects.flatMap(subject => subject.topics.map((topic, index) => {
    const untilExam = daysUntil(subject.exam, today)
    const sinceStudy = daysSince(topic.lastStudiedAt, today)
    const sinceSkipped = daysSince(topic.lastSkippedAt, today)
    const urgency = untilExam === null || untilExam < 0 ? 0 : Math.max(0, 35 - untilExam) / 35 * 40
    const mastery = (100 - Number(topic.mastery || 0)) / 100 * 35
    const difficulty = ({ Easy: 2, Medium: 5, Hard: 8 }[topic.difficulty] || 5)
    const revision = sinceStudy === null ? (topic.done ? 0 : 8) : Math.min(sinceStudy / 14, 1) * 15
    const completionPenalty = topic.done ? 18 : 0
    const masteryPenalty = Number(topic.mastery || 0) >= 90 ? 12 : 0
    const skipBoost = sinceSkipped === null ? 0 : Math.max(0, 25 - sinceSkipped)
    const score = urgency + mastery + difficulty + revision + skipBoost - completionPenalty - masteryPenalty
    const reasons = []
    if (untilExam !== null && untilExam >= 0 && untilExam <= 14) reasons.push(`Exam in ${untilExam} day${untilExam === 1 ? '' : 's'}`)
    if (Number(topic.mastery || 0) < 60) reasons.push(`${Number(topic.mastery || 0)}% mastery leaves room to improve`)
    if (sinceStudy !== null && sinceStudy >= 5) reasons.push(`Last studied ${sinceStudy} days ago`)
    const recentlySkipped = sinceSkipped !== null && sinceSkipped <= 7
    if (sinceStudy === null && !topic.done && !recentlySkipped) reasons.push('No completed study session')
    if (recentlySkipped) reasons.push('Previously skipped; bring it forward')
    if (topic.difficulty === 'Hard') reasons.push('Hard topic may need extra practice')
    if (topic.done) reasons.push('Completed topics receive lower priority')
    return {
      ...topic,
      subjectId: subject.id,
      subjectName: subject.name,
      exam: subject.exam,
      topicIndex: index,
      score,
      reasons: reasons.length ? reasons : ['A useful topic to keep your progress moving'],
    }
  })).sort((a, b) => b.score - a.score)
}

export function generateStudyPlan(recommendations, availableMinutes) {
  let remaining = Math.max(0, Number(availableMinutes) || 0)
  const sessions = []
  const notIncluded = []
  for (const topic of recommendations) {
    const duration = Math.max(5, Number(topic.duration) || 30)
    if (duration <= remaining) {
      sessions.push({ ...topic, duration })
      remaining -= duration
    } else {
      notIncluded.push({ ...topic, duration, reason: `Needs ${duration} min; only ${remaining} min remain` })
    }
  }
  return { sessions, notIncluded, usedMinutes: Number(availableMinutes) - remaining, remainingMinutes: remaining }
}

// Small, rule-based helpers for choosing topics and fitting them into a study block.

function daysUntil(date, today) {
  if (!date || date === 'Not set') return null
  const exam = new Date(`${date}T00:00:00`)
  if (Number.isNaN(exam.getTime())) return null
  return Math.ceil((exam - today) / 86400000)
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
    const urgency = untilExam === null || untilExam < 0 ? 0 : Math.max(0, 35 - untilExam) / 35 * 40
    const mastery = (100 - Number(topic.mastery || 0)) / 100 * 35
    const difficulty = ({ Easy: 2, Medium: 5, Hard: 8 }[topic.difficulty] || 5)
    const revision = sinceStudy === null ? (topic.done ? 0 : 8) : Math.min(sinceStudy / 14, 1) * 15
    const completionPenalty = topic.done ? 18 : 0
    const masteryPenalty = Number(topic.mastery || 0) >= 90 ? 12 : 0
    const score = urgency + mastery + difficulty + revision - completionPenalty - masteryPenalty
    const reasons = []
    if (untilExam !== null && untilExam >= 0 && untilExam <= 14) reasons.push(`Exam in ${untilExam} day${untilExam === 1 ? '' : 's'}`)
    if (Number(topic.mastery || 0) < 60) reasons.push(`${Number(topic.mastery || 0)}% mastery leaves room to improve`)
    if (sinceStudy !== null && sinceStudy >= 5) reasons.push(`Last studied ${sinceStudy} days ago`)
    if (sinceStudy === null && !topic.done) reasons.push('Not studied yet')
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

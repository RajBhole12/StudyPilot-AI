import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { calculateRecoveryCapacity, generateRecoveryPlan, generateStudyPlan, getUpcomingExamSubjects, recommendTopics } from './planner.js'
import { buildPerformanceIntelligence, getTopicAttentionReasons } from './performance.js'

const SUBJECTS_KEY = 'studypilot.subjects.v1'
const SESSIONS_KEY = 'studypilot.sessions.v1'
const SETTINGS_KEY = 'studypilot.settings.v1'
const DEFAULT_SETTINGS = { studentName: '', course: '', dailyStudyGoalMinutes: 120 }
const STUDY_GOAL_OPTIONS = [30, 60, 90, 120, 150, 180]

function formatExamDate(value) {
  if (!value || value === 'Not set') return 'Not set'
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value)
  return Number.isNaN(date.getTime()) ? 'Not set' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function readSubjects() {
  try {
    const saved = localStorage.getItem(SUBJECTS_KEY)
    if (saved) return JSON.parse(saved).map(subject => {
      let exam = subject.exam || 'Not set'
      if (exam !== 'Not set' && !/^\d{4}-\d{2}-\d{2}$/.test(exam)) {
        const oldDate = new Date(exam)
        exam = Number.isNaN(oldDate.getTime()) ? 'Not set' : `${oldDate.getFullYear()}-${String(oldDate.getMonth() + 1).padStart(2, '0')}-${String(oldDate.getDate()).padStart(2, '0')}`
      }
      return { ...subject, exam, topics: (subject.topics || []).map(topic => ({ ...topic, lastStudiedAt: topic.lastStudiedAt || null })) }
    })
  } catch { /* Fall back to starter data if saved data is unavailable. */ }
  return starterSubjects
}

function readSessions() {
  try { return JSON.parse(localStorage.getItem(SESSIONS_KEY) || '[]') } catch { return [] }
}

function readSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null')
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return { ...DEFAULT_SETTINGS }
    const goal = Number(saved.dailyStudyGoalMinutes)
    return {
      studentName: typeof saved.studentName === 'string' ? saved.studentName : '',
      course: typeof saved.course === 'string' ? saved.course : '',
      dailyStudyGoalMinutes: STUDY_GOAL_OPTIONS.includes(goal) ? goal : DEFAULT_SETTINGS.dailyStudyGoalMinutes,
    }
  } catch { return { ...DEFAULT_SETTINGS } }
}

function getInitials(name) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return 'S'
  return words.length > 1
    ? words.slice(0, 2).map(word => word[0]).join('').toUpperCase()
    : words[0].slice(0, 2).toUpperCase()
}

function formatStudyTime(minutes) {
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  if (!hours) return `${remainder} min`
  return remainder ? `${hours} hr ${remainder} min` : `${hours} hr`
}

function displayPlannerReasons(reasons = []) {
  const updated = reasons.map(reason => reason === 'Not studied yet' ? 'No completed study session' : reason)
  const hasSkippedReason = updated.includes('Previously skipped; bring it forward')
  return [...new Set(hasSkippedReason ? updated.filter(reason => reason !== 'No completed study session') : updated)]
}

function parseDate(value) {
  if (!value) return null
  const dateOnly = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (dateOnly) {
    const year = Number(dateOnly[1])
    const month = Number(dateOnly[2])
    const day = Number(dateOnly[3])
    const date = new Date(`${value}T12:00:00`)
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
    return date
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const starterSubjects = [
  { id: 1, name: 'Artificial Intelligence', color: 'indigo', exam: '2026-12-14', progress: 71, topics: [{ name: 'Search Algorithms', difficulty: 'Medium', duration: 35, mastery: 71, done: false }, { name: 'Knowledge Representation', difficulty: 'Hard', duration: 50, mastery: 62, done: false }, { name: 'Machine Learning Basics', difficulty: 'Medium', duration: 40, mastery: 80, done: true }] },
  { id: 2, name: 'Computer Security', color: 'purple', exam: '2026-12-02', progress: 58, topics: [{ name: 'Network Threats', difficulty: 'Hard', duration: 40, mastery: 58, done: false }, { name: 'Cryptography Fundamentals', difficulty: 'Medium', duration: 45, mastery: 65, done: false }, { name: 'Access Control', difficulty: 'Easy', duration: 30, mastery: 51, done: true }] },
  { id: 3, name: 'Software Testing', color: 'blue', exam: '2026-12-06', progress: 42, topics: [{ name: 'White Box Testing', difficulty: 'Hard', duration: 45, mastery: 42, done: false }, { name: 'Test Case Design', difficulty: 'Medium', duration: 35, mastery: 48, done: false }, { name: 'Unit Testing', difficulty: 'Easy', duration: 30, mastery: 36, done: true }] },
]
function Icon({ name, size = 19 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M4 5.5v13A2.5 2.5 0 0 1 6.5 16H20M8 7h8"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    chart: <><path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 6-7"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19 15 2 1-2 3-2-1-2 1v2h-4v-2l-2-1-2 1-2-3 2-1v-2l-2-1 2-3 2 1 2-1V7h4v2l2 1 2-1 2 3-2 1z"/></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 16 .9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16Z"/></>,
    arrow: <path d="M5 12h14M13 6l6 6-6 6"/>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}
function App() {
  const [active, setActive] = useState('Dashboard')
  const [subjects, setSubjects] = useState(readSubjects)
  const [sessionHistory, setSessionHistory] = useState(readSessions)
  const [settings, setSettings] = useState(readSettings)
  const [settingsDraft, setSettingsDraft] = useState(settings)
  const [availableMinutes, setAvailableMinutes] = useState(() => Math.min(120, readSettings().dailyStudyGoalMinutes))
  const [settingsMessage, setSettingsMessage] = useState('')
  const [pendingDataAction, setPendingDataAction] = useState('')
  const [planIds, setPlanIds] = useState(() => readSessions().filter(item => ['planned', 'in progress'].includes(item.status)).map(item => item.id))
  const [hasGeneratedPlan, setHasGeneratedPlan] = useState(() => readSessions().some(item => ['planned', 'in progress'].includes(item.status)))
  const [selectedSubject, setSelectedSubject] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [subjectName, setSubjectName] = useState('')
  const [examDate, setExamDate] = useState('')
  const [rescueSubjectId, setRescueSubjectId] = useState('')
  const [rescueResult, setRescueResult] = useState(null)
  const [topicDifficulty, setTopicDifficulty] = useState('Medium')
  const [topicDuration, setTopicDuration] = useState('30')
  const [topicMastery, setTopicMastery] = useState('0')
  const [topicDone, setTopicDone] = useState(false)
  const [sessionToComplete, setSessionToComplete] = useState(null)
  const [completionMastery, setCompletionMastery] = useState(0)
  const [actualMinutes, setActualMinutes] = useState(1)
  const [markTopicComplete, setMarkTopicComplete] = useState(false)
  const [coachSubjectId, setCoachSubjectId] = useState('')
  const [coachTopicName, setCoachTopicName] = useState('')
  const [coachGuide, setCoachGuide] = useState(null)
  const [coachError, setCoachError] = useState('')
  const [coachLoading, setCoachLoading] = useState(false)
  const nav = [['Dashboard', 'grid'], ['My subjects', 'book'], ['Study planner', 'calendar'], ['Study Coach', 'spark'], ['Progress', 'chart']]
  const recommendations = useMemo(() => recommendTopics(subjects), [subjects])
  const coachSubject = subjects.find(subject => String(subject.id) === coachSubjectId) || subjects[0]
  const coachTopic = coachSubject?.topics.find(topic => topic.name === coachTopicName) || coachSubject?.topics[0]
  const progressData = useMemo(() => {
    const allTopics = subjects.flatMap(subject => (subject.topics || []).map(topic => ({ ...topic, subjectId: subject.id, subjectName: subject.name, color: subject.color, exam: subject.exam })))
    const completedSessions = sessionHistory.filter(session => session.status === 'completed')
    const totalStudyMinutes = completedSessions.reduce((total, session) => total + Math.max(0, Number(session.actualDuration) || 0), 0)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const activity = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today)
      date.setDate(today.getDate() - (6 - index))
      const nextDate = new Date(date)
      nextDate.setDate(date.getDate() + 1)
      const minutes = completedSessions.reduce((total, session) => {
        const completedAt = parseDate(session.completedAt)
        return completedAt && completedAt >= date && completedAt < nextDate
          ? total + Math.max(0, Number(session.actualDuration) || 0)
          : total
      }, 0)
      return { date, minutes, label: date.toLocaleDateString('en-US', { weekday: 'short' }), fullLabel: date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) }
    })
    const subjectsProgress = subjects.map(subject => {
      const topics = subject.topics || []
      const mastery = topics.length ? Math.round(topics.reduce((sum, topic) => sum + (Number(topic.mastery) || 0), 0) / topics.length) : 0
      return { ...subject, mastery, topicCount: topics.length, completedCount: topics.filter(topic => topic.done).length }
    })
    const now = new Date()
    const attentionTopics = allTopics.map(topic => ({ ...topic, reasons: getTopicAttentionReasons(topic, now) }))
      .filter(topic => topic.reasons.length)
    const upcomingExams = subjects.map(subject => ({ ...subject, examDate: parseDate(subject.exam) }))
      .filter(subject => subject.examDate && subject.examDate >= today && subject.exam !== 'Not set')
      .sort((a, b) => a.examDate - b.examDate)
    return {
      allTopics,
      completedSessions,
      totalStudyMinutes,
      activity,
      subjectsProgress,
      attentionTopics,
      upcomingExams,
      averageMastery: allTopics.length ? Math.round(allTopics.reduce((sum, topic) => sum + (Number(topic.mastery) || 0), 0) / allTopics.length) : 0,
    }
  }, [subjects, sessionHistory])
  const performanceIntelligence = useMemo(() => buildPerformanceIntelligence({
    allTopics: progressData.allTopics,
    subjectsProgress: progressData.subjectsProgress,
    sessionHistory,
    attentionTopics: progressData.attentionTopics,
    recommendations,
  }), [progressData, sessionHistory, recommendations])
  const activityMax = Math.max(1, ...progressData.activity.map(day => day.minutes))
  const weekMinutes = progressData.activity.reduce((sum, day) => sum + day.minutes, 0)
  const rescueSubjects = subjects.filter(subject => {
    const days = calculateRecoveryCapacity(subject.exam, settings.dailyStudyGoalMinutes, availableMinutes).daysRemaining
    return days !== null && days >= 0
  })
  const currentPlan = planIds.map(id => sessionHistory.find(item => item.id === id)).filter(Boolean).map(session => {
    const subject = subjects.find(item => item.id === session.subjectId)
    const topic = subject?.topics[session.topicIndex]
    return { ...session, subjectName: subject?.name || 'Subject removed', topicName: topic?.name || 'Topic removed' }
  })
  const historyItems = sessionHistory.filter(item => ['completed', 'skipped'].includes(item.status)).slice(-5).reverse().map(session => {
    const subject = subjects.find(item => item.id === session.subjectId)
    const topic = subject?.topics[session.topicIndex]
    return { ...session, subjectName: subject?.name || 'Subject removed', topicName: topic?.name || 'Topic removed' }
  })
  const dashboardRecommendations = recommendations.filter(topic => !topic.done).slice(0, 3)
  const dashboardPlan = currentPlan.filter(session => ['planned', 'in progress', 'completed'].includes(session.status))
  const upcomingExams = progressData.upcomingExams.map(subject => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const examDay = new Date(subject.examDate)
    examDay.setHours(0, 0, 0, 0)
    const daysUntil = Math.round((Date.UTC(examDay.getFullYear(), examDay.getMonth(), examDay.getDate()) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000)
    return { ...subject, daysUntil }
  })
  const recentActivity = progressData.completedSessions.map(session => {
    const subject = subjects.find(item => item.id === session.subjectId)
    const topic = subject?.topics[session.topicIndex]
    return { ...session, subjectName: subject?.name || 'Subject removed', topicName: topic?.name || 'Topic removed', completedDate: parseDate(session.completedAt) }
  }).filter(session => session.completedDate).sort((a, b) => b.completedDate - a.completedDate).slice(0, 4)

  useEffect(() => {
    try { localStorage.setItem(SUBJECTS_KEY, JSON.stringify(subjects)) } catch { /* Storage may be unavailable in private browsing. */ }
  }, [subjects])
  useEffect(() => {
    try { localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessionHistory)) } catch { /* Storage may be unavailable in private browsing. */ }
  }, [sessionHistory])

  const generateCoachGuide = async event => {
    event.preventDefault()
    if (!coachSubject || !coachTopic) {
      setCoachError('Add a subject and at least one topic in My Subjects to use the Study Coach.')
      return
    }
    setCoachLoading(true)
    setCoachError('')
    setCoachGuide(null)
    try {
      const response = await fetch('/api/study-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: coachSubject.name,
          topic: coachTopic.name,
          difficulty: coachTopic.difficulty,
          mastery: coachTopic.mastery,
          completed: coachTopic.done,
          subjectProgress: coachSubject.progress,
          examDate: coachSubject.exam,
        }),
      })
      let result
      try { result = await response.json() } catch {
        throw new Error(response.status === 404
          ? 'The Study Coach API is unavailable. Run this project with Vercel CLI or open its Vercel deployment.'
          : 'The Study Coach returned an unreadable response. Please try again.')
      }
      if (!response.ok) throw new Error(result.error || 'Could not generate a study guide. Please try again.')
      setCoachGuide(result)
    } catch (error) {
      setCoachError(error.message || 'Could not connect to the Study Coach. Check that the dev server is running and try again.')
    } finally {
      setCoachLoading(false)
    }
  }

  const updateSession = (id, status) => {
    if (status === 'completed') {
      const session = sessionHistory.find(item => item.id === id)
      if (session) openCompletion(session)
      return
    }
    const now = new Date().toISOString()
    setSessionHistory(items => items.map(item => item.id === id ? { ...item, status, ...(status === 'in progress' ? { startedAt: now } : {}), ...(status === 'skipped' ? { skippedAt: now } : {}) } : item))
    if (status === 'skipped') {
      const session = sessionHistory.find(item => item.id === id)
      if (session) updateSubject(session.subjectId, topics => topics.map((topic, index) => index === session.topicIndex ? { ...topic, lastSkippedAt: now } : topic))
    }
  }
  const openCompletion = session => {
    const topic = subjects.find(item => item.id === session.subjectId)?.topics[session.topicIndex]
    const elapsed = session.startedAt ? Math.floor((new Date().getTime() - new Date(session.startedAt).getTime()) / 60000) : 0
    setCompletionMastery(Math.max(0, Math.min(100, Number(topic?.mastery) || 0)))
    setActualMinutes(Math.max(1, elapsed || Number(session.duration) || 1))
    setMarkTopicComplete(Boolean(topic?.done))
    setSessionToComplete(session)
  }
  const completeSession = event => {
    event.preventDefault()
    if (!sessionToComplete) return
    const now = new Date().toISOString()
    const session = sessionToComplete
    const mastery = Math.max(0, Math.min(100, Number(completionMastery) || 0))
    setSessionHistory(items => items.map(item => item.id === session.id
      ? { ...item, status: 'completed', completedAt: now, actualDuration: Math.max(1, Number(actualMinutes) || 1) }
      : item))
    updateSubject(session.subjectId, topics => topics.map((topic, index) => index === session.topicIndex
      ? { ...topic, mastery, done: markTopicComplete, lastStudiedAt: now }
      : topic))
    setSessionToComplete(null)
  }
  const makePlan = () => {
    setHasGeneratedPlan(true)
    const now = new Date().toISOString()
    const activePlanSessions = sessionHistory.filter(item => planIds.includes(item.id) && ['planned', 'in progress', 'skipped'].includes(item.status))
    const unfinishedKeys = new Set(activePlanSessions.map(item => `${item.subjectId}-${item.topicIndex}`))
    const newlyMissedKeys = new Set(activePlanSessions.filter(item => ['planned', 'in progress'].includes(item.status)).map(item => `${item.subjectId}-${item.topicIndex}`))
    const updatedSubjects = subjects.map(subject => ({
      ...subject,
      topics: subject.topics.map((topic, index) => newlyMissedKeys.has(`${subject.id}-${index}`) ? { ...topic, lastSkippedAt: now } : topic),
    }))
    const freshRecommendations = recommendTopics(updatedSubjects)
    const prioritizedRecommendations = [
      ...freshRecommendations.filter(topic => unfinishedKeys.has(`${topic.subjectId}-${topic.topicIndex}`)),
      ...freshRecommendations.filter(topic => !unfinishedKeys.has(`${topic.subjectId}-${topic.topicIndex}`)),
    ]
    const dailyAvailableMinutes = Math.min(availableMinutes, settings.dailyStudyGoalMinutes)
    const generated = generateStudyPlan(prioritizedRecommendations, dailyAvailableMinutes)
    const newSessions = generated.sessions.map(topic => ({ id: `${Date.now()}-${topic.subjectId}-${topic.topicIndex}-${Math.random().toString(36).slice(2, 7)}`, subjectId: topic.subjectId, topicIndex: topic.topicIndex, duration: topic.duration, priority: topic.score >= 65 ? 'High' : topic.score >= 40 ? 'Medium' : 'Low', reasons: topic.reasons, status: 'planned', createdAt: now }))
    setSubjects(updatedSubjects)
    setSessionHistory(items => [...items.map(item => planIds.includes(item.id) && ['planned', 'in progress'].includes(item.status) ? { ...item, status: 'skipped', skippedAt: now } : item), ...newSessions])
    setPlanIds(newSessions.map(item => item.id))
  }
  const makeRescuePlan = () => {
    const subject = subjects.find(item => String(item.id) === String(rescueSubjectId))
    if (!subject) return
    const capacity = calculateRecoveryCapacity(subject.exam, settings.dailyStudyGoalMinutes, availableMinutes)
    const relevantSessions = sessionHistory.filter(item => item.subjectId === subject.id && ['planned', 'in progress', 'skipped'].includes(item.status))
    const unfinished = new Set(relevantSessions.map(item => item.topicIndex))
    const newlyMissed = new Set(relevantSessions.filter(item => ['planned', 'in progress'].includes(item.status)).map(item => item.topicIndex))
    const updatedSubjects = subjects.map(item => item.id !== subject.id ? item : { ...item, topics: item.topics.map((topic, index) => newlyMissed.has(index) ? { ...topic, lastSkippedAt: new Date().toISOString() } : topic) })
    const ranked = recommendTopics(updatedSubjects).filter(topic => topic.subjectId === subject.id && (!topic.done || Number(topic.mastery || 0) < 60))
      .map(topic => unfinished.has(topic.topicIndex) ? { ...topic, reasons: [...topic.reasons, 'Unfinished session carried forward'] } : topic)
      .sort((a, b) => Number(unfinished.has(b.topicIndex)) - Number(unfinished.has(a.topicIndex)) || b.score - a.score)
    const result = generateRecoveryPlan(subject, ranked, capacity.availableMinutes)
    const now = new Date().toISOString()
    const newSessions = result.sessions.map(topic => ({ id: `${Date.now()}-${topic.subjectId}-${topic.topicIndex}-${Math.random().toString(36).slice(2, 7)}`, subjectId: topic.subjectId, topicIndex: topic.topicIndex, duration: topic.duration, priority: topic.score >= 65 ? 'High' : topic.score >= 40 ? 'Medium' : 'Low', reasons: topic.reasons, status: 'planned', createdAt: now }))
    setSessionHistory(items => [...items.map(item => relevantSessions.some(active => active.id === item.id) && ['planned', 'in progress'].includes(item.status) ? { ...item, status: 'skipped', skippedAt: now } : item), ...newSessions])
    setSubjects(updatedSubjects)
    setPlanIds(newSessions.map(item => item.id))
    setRescueResult({ ...result, ...capacity, subjectName: subject.name, exam: subject.exam, generatedAt: now })
  }
  const updateSubject = (subjectId, updateTopics) => {
    const subject = subjects.find(item => item.id === subjectId)
    if (!subject) return
    const topics = updateTopics(subject.topics)
    const progress = topics.length
      ? Math.round(topics.reduce((total, topic) => total + (topic.done ? Math.max(100, Number(topic.mastery) || 0) : Number(topic.mastery) || 0), 0) / topics.length)
      : 0
    const updated = { ...subject, topics, progress }
    setSubjects(current => current.map(item => item.id === subjectId ? updated : item))
    setSelectedSubject(current => current?.id === subjectId ? updated : current)
  }
  const closeForm = () => {
    setShowForm(false)
    setSubjectName('')
    setExamDate('')
    setTopicDifficulty('Medium')
    setTopicDuration('30')
    setTopicMastery('0')
    setTopicDone(false)
  }
  const addSubject = (event) => {
    event.preventDefault()
    if (!subjectName.trim()) return
    if (selectedSubject) {
      const topic = { name: subjectName.trim(), difficulty: topicDifficulty, duration: Number(topicDuration), mastery: Number(topicMastery), done: topicDone, lastStudiedAt: null }
      updateSubject(selectedSubject.id, topics => [...topics, topic])
      closeForm()
      return
    }
    const subject = { id: subjects.reduce((maxId, item) => Math.max(maxId, Number(item.id) || 0), 0) + 1, name: subjectName.trim(), color: ['indigo', 'purple', 'blue'][subjects.length % 3], exam: examDate || 'Not set', progress: 0, topics: [] }
    setSubjects([...subjects, subject]); setSubjectName(''); setExamDate(''); setShowForm(false)
  }
  const openSubjects = () => { setActive('My subjects'); setSelectedSubject(null) }
  const openSettings = () => {
    setSettingsDraft(settings)
    setSettingsMessage('')
    setSelectedSubject(null)
    setActive('Settings')
  }
  const saveSettings = event => {
    event.preventDefault()
    const updated = {
      ...settingsDraft,
      studentName: settingsDraft.studentName.trim(),
      course: settingsDraft.course.trim(),
    }
    setSettings(updated)
    setSettingsDraft(updated)
    setAvailableMinutes(current => Math.min(current, updated.dailyStudyGoalMinutes))
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated))
      setSettingsMessage('Settings saved.')
    } catch {
      setSettingsMessage('Settings could not be saved in this browser.')
    }
  }
  const confirmDataAction = () => {
    if (pendingDataAction === 'reset-progress') {
      setSubjects(current => current.map(subject => ({
        ...subject,
        progress: 0,
        topics: subject.topics.map(topic => ({ ...topic, mastery: 0, done: false, lastStudiedAt: null })),
      })))
      setSessionHistory([])
      setPlanIds([])
      setHasGeneratedPlan(false)
      try { localStorage.setItem(SESSIONS_KEY, '[]') } catch { /* Storage may be unavailable in private browsing. */ }
    }
    if (pendingDataAction === 'clear-all') {
      setSubjects([])
      setSessionHistory([])
      setPlanIds([])
      setHasGeneratedPlan(false)
      setSettings({ ...DEFAULT_SETTINGS })
      setSettingsDraft({ ...DEFAULT_SETTINGS })
      setSettingsMessage('')
      try { localStorage.setItem(SUBJECTS_KEY, '[]') } catch { /* Storage may be unavailable in private browsing. */ }
      try { localStorage.setItem(SESSIONS_KEY, '[]') } catch { /* Storage may be unavailable in private browsing. */ }
      try { localStorage.removeItem(SETTINGS_KEY) } catch { /* Storage may be unavailable in private browsing. */ }
    }
    setPendingDataAction('')
  }
  return <div className="app-shell">
    <aside className="sidebar"><a className="brand" href="#home" aria-label="StudyPilot home"><span className="brand-mark"><Icon name="spark" size={20}/></span><span>study<span className="brand-light">pilot</span><small>STUDY SMARTER. STAY AHEAD.</small></span></a><div className="nav-label">WORKSPACE</div><nav aria-label="Workspace navigation">{nav.map(([label, icon]) => <button aria-label={label} title={label} key={label} className={`nav-item ${active === label ? 'active' : ''}`} onClick={() => { setActive(label); setSelectedSubject(null) }}><Icon name={icon}/><span>{label}</span>{active === label && <i/>}</button>)}</nav><div className="sidebar-bottom"><button aria-label="Settings" title="Settings" className={`nav-item ${active === 'Settings' ? 'active' : ''}`} onClick={openSettings}><Icon name="settings"/><span>Settings</span></button><div className="profile"><div className="avatar">{getInitials(settings.studentName)}</div><div><strong>{settings.studentName || 'Student'}</strong><span>{settings.course || 'Student account'}</span></div><span className="dots">...</span></div></div></aside>
    <main className="main-area"><header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>{selectedSubject?.name || active}</strong></div><div className="topbar-right"><span className="today-date">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span><button className="icon-button" aria-label="Notifications"><span className="notification-dot"/>o</button><div className="top-avatar">{getInitials(settings.studentName)}</div></div></header>
      {active === 'Study Coach' ? <div className="content coach-content">
        <section className="subjects-title-row coach-title"><div><div className="eyebrow">YOUR PERSONAL LEARNING GUIDE</div><h1>AI Study Coach</h1><p className="subheading">Get a clear explanation, a quick review, and practice for any topic.</p></div><span className={`coach-badge ${coachGuide?.source === 'offline' ? 'coach-offline-badge' : ''}`}><Icon name="spark" size={15}/>{coachGuide?.source === 'offline' ? 'Offline guide · not AI-generated' : 'Powered by OpenAI'}</span></section>
        <form className="panel coach-picker" onSubmit={generateCoachGuide}>
          <div className="coach-picker-heading"><div><h2>Choose what you’re studying</h2><p>Your mastery and subject details help tailor the guide.</p></div></div>
          <div className="coach-fields">
            <label className="settings-field">Subject<select value={coachSubject ? String(coachSubject.id) : ''} onChange={event => { const nextSubject = subjects.find(subject => String(subject.id) === event.target.value); setCoachSubjectId(event.target.value); setCoachTopicName(nextSubject?.topics[0]?.name || ''); setCoachGuide(null); setCoachError('') }} required disabled={!subjects.length}><option value="" disabled>Select a subject</option>{subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label>
            <label className="settings-field">Topic<select value={coachTopic?.name || ''} onChange={event => { setCoachTopicName(event.target.value); setCoachGuide(null); setCoachError('') }} required disabled={!coachSubject?.topics.length}><option value="" disabled>Select a topic</option>{coachSubject?.topics.map((topic, index) => <option key={`${topic.name}-${index}`} value={topic.name}>{topic.name}</option>)}</select></label>
            <button className="primary-button coach-generate" type="submit" disabled={coachLoading || !coachTopic}>{coachLoading ? 'Creating your guide…' : 'Generate study guide'} {!coachLoading && <Icon name="arrow" size={16}/>}</button>
          </div>
          {!subjects.length && <p className="coach-empty">Add a subject and some topics to your study library to get started.</p>}
          {subjects.length > 0 && !coachSubject?.topics.length && <p className="coach-empty">This subject has no topics yet. Add a topic in My Subjects to create a guide.</p>}
          {coachError && <p className="coach-error" role="alert">{coachError}</p>}
        </form>
        {coachLoading && <section className="panel coach-loading" role="status"><span className="coach-loader"/><div><strong>Building your study guide</strong><p>The coach is preparing an explanation and five practice questions.</p></div></section>}
        {coachGuide && <div className="coach-guide">
          <section className="panel coach-section"><div className="coach-section-heading"><span className="coach-section-number">01</span><div><span className="eyebrow">START WITH THE BASICS</span><h2>{coachTopic?.name}</h2><p>{coachSubject?.name} · {coachTopic?.difficulty} · {coachTopic?.mastery}% mastery</p></div></div><p className="coach-prose">{coachGuide.explanation}</p></section>
          <section className="panel coach-section coach-summary"><div className="coach-section-heading"><span className="coach-section-number">02</span><div><span className="eyebrow">QUICK REVISION</span><h2>Remember the key ideas</h2></div></div><p className="coach-prose">{coachGuide.summary}</p></section>
          <section className="panel coach-section coach-questions"><div className="coach-section-heading"><span className="coach-section-number">03</span><div><span className="eyebrow">CHECK YOUR UNDERSTANDING</span><h2>Practice questions</h2><p>Try each one before revealing its answer.</p></div></div><div className="coach-question-list">{coachGuide.questions.map((item, index) => <article className="coach-question" key={`${index}-${item.question}`}><h3><span>{String(index + 1).padStart(2, '0')}</span>{item.question}</h3><details><summary>Show answer</summary><p>{item.answer}</p></details></article>)}</div></section>
        </div>}
      </div> : active === 'Progress' ? <div className="content progress-content">
        <section className="subjects-title-row progress-title"><div><div className="eyebrow">YOUR LEARNING AT A GLANCE</div><h1>Progress</h1><p className="subheading">See what you’ve learned and where to focus next.</p></div><span className="progress-period">Last 7 days</span></section>
        <section className="progress-stats" aria-label="Overall study statistics">
          <article className="progress-stat"><span>Total subjects</span><strong>{subjects.length}</strong><small>In your study library</small></article>
          <article className="progress-stat"><span>Total topics</span><strong>{progressData.allTopics.length}</strong><small>{progressData.allTopics.filter(topic => topic.done).length} marked complete</small></article>
          <article className="progress-stat"><span>Completed topics</span><strong>{progressData.allTopics.filter(topic => topic.done).length}</strong><small>Across all subjects</small></article>
          <article className="progress-stat"><span>Average mastery</span><strong>{progressData.allTopics.length ? `${progressData.averageMastery}%` : '—'}</strong><small>{progressData.allTopics.length ? 'Across all topics' : 'Add topics to begin'}</small></article>
          <article className="progress-stat"><span>Study sessions</span><strong>{progressData.completedSessions.length}</strong><small>Completed sessions</small></article>
          <article className="progress-stat"><span>Total study time</span><strong className="time-value">{formatStudyTime(progressData.totalStudyMinutes)}</strong><small>From completed sessions</small></article>
        </section>
        <div className="progress-main-grid">
          <section className="panel subject-progress-panel"><div className="panel-heading"><div><h3>Subject progress</h3><p>Mastery calculated from each subject’s topics.</p></div></div>
            {progressData.subjectsProgress.length ? <div className="progress-subject-list">{progressData.subjectsProgress.map(subject => <article className="progress-subject" key={subject.id}><div className="progress-subject-heading"><span className={`subject-dot ${subject.color || 'indigo'}`}/><strong>{subject.name}</strong><b>{subject.topicCount ? `${subject.mastery}%` : '—'}</b></div><div className="progress-subject-track" role="progressbar" aria-label={`${subject.name} mastery`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={subject.mastery}><i className={subject.color || 'indigo'} style={{ width: `${subject.mastery}%` }}/></div><div className="progress-subject-meta"><span>{subject.topicCount} {subject.topicCount === 1 ? 'topic' : 'topics'}</span><span>{subject.completedCount} complete</span></div></article>)}</div> : <p className="progress-empty">Add a subject to see your progress here.</p>}
          </section>
          <section className="panel activity-panel"><div className="panel-heading"><div><h3>Weekly study activity</h3><p>{formatStudyTime(weekMinutes)} studied in the last 7 days</p></div><span className="activity-key"><i/> Study time</span></div>
            <div className="activity-chart" role="img" aria-label={`Study minutes over the last seven days: ${progressData.activity.map(day => `${day.fullLabel}, ${day.minutes} minutes`).join('; ')}`}>
              {progressData.activity.map(day => <div className="activity-day" key={day.date.toISOString()} title={`${day.fullLabel}: ${formatStudyTime(day.minutes)}`}><span className="activity-value">{day.minutes ? `${day.minutes}m` : ''}</span><div className="activity-bar-slot"><i className={day.minutes ? '' : 'empty'} style={{ height: `${day.minutes ? Math.max(8, day.minutes / activityMax * 100) : 4}%` }}/></div><span className="activity-label">{day.label}</span></div>)}
            </div><div className="activity-footnote">Minutes come from completed sessions only.</div>
          </section>
        </div>
        <div className="progress-lower-grid">
          <section className="panel attention-panel"><div className="panel-heading"><div><h3>Areas needing attention</h3><p>Topics that may benefit from another focused session.</p></div><span className="attention-count">{progressData.attentionTopics.length}</span></div>
            {progressData.attentionTopics.length ? <div className="attention-list">{progressData.attentionTopics.slice(0, 8).map((topic, index) => <article className="attention-item" key={`${topic.subjectId}-${topic.name}-${index}`}><div><strong>{topic.name}</strong><span>{topic.subjectName} · {Number(topic.mastery) || 0}% mastery</span></div><div className="attention-reasons">{topic.reasons.map(reason => <small key={reason}>{reason}</small>)}</div></article>)}</div> : <p className="progress-empty">No topics need attention based on your current mastery, difficulty, and study dates.</p>}
            {progressData.upcomingExams.length > 0 && <div className="upcoming-exams"><h4>Upcoming exams</h4>{progressData.upcomingExams.slice(0, 3).map(subject => <div className="upcoming-exam" key={subject.id}><span>{subject.name}</span><strong>{subject.examDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</strong></div>)}</div>}
          </section>
          <section className="panel insights-panel performance-panel"><div className="panel-heading"><div><h3>Performance Intelligence</h3><p>Clear signals from your topics and study sessions.</p></div><span className="insight-spark"><Icon name="spark" size={16}/></span></div>
            <div className="performance-next"><h4>Next study recommendation</h4>{performanceIntelligence.nextTopic ? <><p><strong>{performanceIntelligence.nextTopic.name}</strong><small>{performanceIntelligence.nextTopic.subjectName}</small></p><div className="performance-reason">Why: {performanceIntelligence.nextReason}</div><button className="text-link" onClick={() => setActive('Study planner')}>Open Study Planner <Icon name="arrow" size={14}/></button></> : <p className="performance-empty">{progressData.allTopics.length ? 'No unfinished or low-mastery topics need a next session.' : 'Add a subject and topic to get a next-study recommendation.'}</p>}</div>
            <div className="performance-metrics">
              <article><span>Study consistency</span><strong>{performanceIntelligence.consistencyPercent === null ? 'Not enough sessions yet' : `${performanceIntelligence.consistencyPercent}% completion`}</strong><small>{performanceIntelligence.consistencyPercent === null ? `${performanceIntelligence.activeSessionCount} planned or in-progress; outcomes appear after sessions finish` : `${performanceIntelligence.completedSessionCount} completed and ${performanceIntelligence.skippedSessionCount} skipped; ${performanceIntelligence.activeSessionCount} still planned`}</small></article>
              <article><span>Planned vs actual time</span><strong>{formatStudyTime(performanceIntelligence.completedPlannedMinutes)} planned · {formatStudyTime(performanceIntelligence.completedActualMinutes)} actual</strong><small>{performanceIntelligence.activePlannedMinutes ? `${formatStudyTime(performanceIntelligence.activePlannedMinutes)} more in active sessions` : performanceIntelligence.completedSessionCount ? 'Based on completed sessions' : 'Complete a session to compare planned and actual time'}</small></article>
            </div>
            <div className="performance-attention"><h4>Subjects needing attention</h4>{performanceIntelligence.attentionSubjects.length ? performanceIntelligence.attentionSubjects.slice(0, 3).map(subject => <p key={subject.id}><strong>{subject.name}</strong><small>{subject.mastery}% average mastery across {subject.topicCount} {subject.topicCount === 1 ? 'topic' : 'topics'}</small></p>) : <p className="performance-empty">{subjects.length ? 'No subject averages are below 60%.' : 'Add a subject and topics to see areas needing attention.'}</p>}</div>
          </section>
        </div>
      </div> : active === 'Study planner' ? <div className="content planner-content">
        <section className="subjects-title-row planner-title"><div><div className="eyebrow">YOUR ADAPTIVE STUDY PLAN</div><h1>Study planner</h1><p className="subheading">A focused plan from your topics, progress, and exam dates.</p></div><span className="planner-badge"><Icon name="spark" size={15}/> Rule-based recommendations</span></section>
        <section className="panel rescue-panel"><div className="panel-heading"><div><h3>Exam Rescue Engine</h3><p>Build a recovery plan from unfinished and lower-mastery topics before an upcoming exam.</p></div></div><div className="rescue-controls"><label htmlFor="rescue-exam">Exam to rescue</label><select id="rescue-exam" value={rescueSubjectId} onChange={event => { setRescueSubjectId(event.target.value); setRescueResult(null) }}><option value="">Choose an upcoming exam</option>{rescueSubjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name} · {subject.exam}</option>)}</select><button className="primary-button" disabled={!rescueSubjectId || !rescueSubjects.length} onClick={makeRescuePlan}>Build recovery plan <Icon name="arrow" size={16}/></button></div>
          {!rescueSubjects.length && <p className="rescue-empty" role="status">Rescue planning needs an upcoming exam date. Add or update one in My Subjects to continue. <button className="text-link" onClick={() => { setActive('My subjects'); setSelectedSubject(null) }}>Go to My Subjects <Icon name="arrow" size={14}/></button></p>}
          {rescueResult && <div className="rescue-results" role="status"><div className="rescue-metrics"><div><span>DAYS REMAINING</span><strong>{rescueResult.daysRemaining}</strong></div><div><span>AVAILABLE STUDY TIME</span><strong>{rescueResult.availableMinutes} min</strong></div><div><span>ESTIMATED TIME NEEDED</span><strong>{rescueResult.requiredMinutes} min</strong></div></div><p className="rescue-assumption">Capacity assumes today’s selected study time, then your daily goal on each remaining day.</p><p className={rescueResult.insufficientTime ? 'rescue-warning' : 'rescue-message'}>{rescueResult.topics.length === 0 ? 'No weak or unfinished topics need a recovery session.' : rescueResult.insufficientTime ? `Time is short: ${rescueResult.requiredMinutes - rescueResult.availableMinutes} more minutes are needed for all identified topics. This plan prioritizes what fits; it cannot guarantee full preparation.` : 'The identified topics fit within the estimated capacity. Keep checking in and regenerate if a session is missed.'}</p><div className="rescue-topic-columns"><div><h4>Highest-priority topics</h4>{rescueResult.topics.length ? rescueResult.topics.slice(0, 5).map(topic => <p key={`${topic.subjectId}-${topic.topicIndex}`}>{topic.name} <small>{Math.round(topic.score)} score · {topic.duration} min</small></p>) : <p><small>No topics need rescue.</small></p>}</div><div><h4>Could not fit</h4>{rescueResult.notIncluded.length ? rescueResult.notIncluded.map(topic => <p key={`${topic.subjectId}-${topic.topicIndex}`}>{topic.name} <small>{topic.reason}</small></p>) : <p><small>{rescueResult.topics.length ? 'All identified topics are in the generated plan.' : 'No topics remain.'}</small></p>}</div></div></div>}
        </section>
        <section className="planner-control panel"><div><h2>How much time do you have?</h2><p>Choose a study window and we’ll fit full topic sessions into it, within your daily goal of {settings.dailyStudyGoalMinutes} minutes.</p></div><div className="planner-controls"><label htmlFor="available-time">Available time</label><select id="available-time" value={availableMinutes} onChange={event => setAvailableMinutes(Number(event.target.value))}>{[30, 45, 60, 90, 120, 180, 240].filter(minutes => minutes <= settings.dailyStudyGoalMinutes).map(minutes => <option key={minutes} value={minutes}>{minutes < 60 ? `${minutes} minutes` : minutes % 60 ? `${Math.floor(minutes / 60)} hour ${minutes % 60} minutes` : `${minutes / 60} hour${minutes === 60 ? '' : 's'}`}</option>)}</select><button className="primary-button" onClick={makePlan}>Generate plan <Icon name="arrow" size={16}/></button></div></section>
        <section className="planner-summary"><div><span>AVAILABLE</span><strong>{Math.min(availableMinutes, settings.dailyStudyGoalMinutes)} min</strong></div><div><span>PLANNED</span><strong>{currentPlan.filter(item => item.status !== 'skipped').reduce((sum, item) => sum + item.duration, 0)} min</strong></div><div><span>COMPLETED SESSIONS</span><strong>{sessionHistory.filter(item => item.status === 'completed').length}</strong></div></section>
        <div className="planner-columns"><section className="panel planner-plan"><div className="panel-heading"><div><h3>Prioritized sessions</h3><p>{currentPlan.length ? 'Work through these in priority order.' : 'Generate a plan to see your sessions here.'}</p></div><button className="text-link" onClick={makePlan}>Regenerate <Icon name="arrow" size={15}/></button></div>
          {currentPlan.length ? <div className="planner-session-list">{currentPlan.map((session, index) => <article className={`planner-session ${session.status}`} key={session.id}><div className="planner-order">{String(index + 1).padStart(2, '0')}</div><div className="planner-session-main"><div className="planner-session-top"><span className="planner-subject">{session.subjectName}</span><span className={`priority-pill ${session.priority.toLowerCase()}`}>{session.priority} priority</span></div><h4>{session.topicName}</h4><div className="planner-session-meta"><span>{session.duration} min planned{session.status === 'completed' && ` · ${Number(session.actualDuration) || 0} min actual`}</span><span>{session.status === 'in progress' ? 'In progress' : session.status === 'completed' ? 'Completed' : session.status === 'skipped' ? 'Skipped' : 'Ready'}</span></div><div className="planner-reasons">{displayPlannerReasons(session.reasons).map(reason => <span key={reason}>{reason}</span>)}</div></div><div className="planner-actions">{session.status === 'planned' ? <><button className="small-action" onClick={() => updateSession(session.id, 'in progress')}>Start</button><button className="planner-skip" onClick={() => updateSession(session.id, 'skipped')}>Skip</button></> : session.status === 'in progress' ? <><button className="small-action" onClick={() => openCompletion(session)}>Complete</button><button className="planner-skip" onClick={() => updateSession(session.id, 'skipped')}>Skip</button></> : null}</div></article>)}</div> : <div className="planner-empty"><span className="planner-empty-icon"><Icon name="calendar" size={21}/></span><strong>Your next study block starts here</strong><p>Pick your available time, then generate a plan from the topics in My Subjects.</p></div>}
        </section><aside className="planner-side"><section className="panel recommendation-guide"><div className="panel-heading"><div><h3>Why these topics?</h3><p>Recommendations use your current data.</p></div></div><div className="guide-item"><b>1</b><span><strong>Exam urgency</strong><small>Closer exams get more weight.</small></span></div><div className="guide-item"><b>2</b><span><strong>Mastery and revision</strong><small>Lower mastery and older study dates rise in priority.</small></span></div><div className="guide-item"><b>3</b><span><strong>Difficulty</strong><small>Hard topics get a small boost, but difficulty stays secondary.</small></span></div></section>
          <section className="panel fit-panel"><div className="panel-heading"><div><h3>Time fit</h3><p>Sessions are kept at their estimated length.</p></div></div><p>A topic only goes into the plan when its full estimated duration fits in the time left. Longer topics are listed below so you can choose a longer block.</p></section></aside></div>
        {hasGeneratedPlan && (() => { const plannedTopicKeys = new Set(currentPlan.map(item => `${item.subjectId}-${item.topicIndex}`)); const fit = generateStudyPlan(recommendations.filter(item => !plannedTopicKeys.has(`${item.subjectId}-${item.topicIndex}`)), Math.max(0, Math.min(availableMinutes, settings.dailyStudyGoalMinutes) - currentPlan.reduce((sum, item) => sum + item.duration, 0))); return fit.notIncluded.length ? <section className="panel not-included"><h3>Topics that need more time</h3><p>These topics did not fit in the remaining study window.</p>{fit.notIncluded.slice(0, 4).map(topic => <div key={`${topic.subjectId}-${topic.topicIndex}`}><span><strong>{topic.name}</strong><small>{topic.subjectName}</small></span><b>{topic.reason}</b></div>)}</section> : null })()}
        <section className="planner-history"><div className="panel-heading"><div><h3>Recent session history</h3><p>Your study activity is saved on this device.</p></div></div>{historyItems.map(item => <div className="history-row" key={item.id}><span className={`history-dot ${item.status}`}/><strong>{item.topicName}</strong><span>{item.subjectName}</span><b>{item.status === 'completed' ? 'Completed' : 'Skipped'}</b></div>)}{historyItems.length === 0 && <p className="empty-topics">Completed and skipped sessions will appear here.</p>}</section>
      </div> : active === 'My subjects' ? <div className="content subjects-content">
        {selectedSubject ? <>
          <button className="back-link" onClick={() => setSelectedSubject(null)}>&#8592; &nbsp;All subjects</button>
          <section className="subjects-title-row"><div><div className="eyebrow">YOUR STUDY LIBRARY</div><h1>{selectedSubject.name}</h1><p className="subheading">Review topics, mastery, and your next steps for this subject.</p></div><button className="secondary-button" onClick={() => setShowForm(true)}>+ Add topic</button></section>
          <section className="subject-detail-card"><div className="detail-summary"><div><span className="detail-label">OVERALL MASTERY</span><strong>{selectedSubject.progress}%</strong></div><div><span className="detail-label">TOPICS</span><strong>{selectedSubject.topics.length}</strong></div><div><span className="detail-label">EXAM DATE</span><strong>{formatExamDate(selectedSubject.exam)}</strong></div></div><div className="detail-track"><i style={{ width: `${selectedSubject.progress}%` }}/></div></section>
          <div className="topics-heading"><div><h2>Topics</h2><p>Build confidence one topic at a time.</p></div><span>{selectedSubject.topics.filter(t => t.done).length} completed</span></div>
          <section className="topics-list">{selectedSubject.topics.length ? selectedSubject.topics.map((topic, index) => <article className="topic-row" key={`${topic.name}-${index}`}><button type="button" className={`topic-check ${topic.done ? 'checked' : ''}`} aria-label={`${topic.done ? 'Mark' : 'Complete'} ${topic.name}`} aria-pressed={topic.done} onClick={() => updateSubject(selectedSubject.id, topics => topics.map((item, itemIndex) => itemIndex === index ? { ...item, done: !item.done } : item))}>{topic.done ? String.fromCharCode(10003) : ''}</button><div className="topic-copy"><strong>{topic.name}</strong><span>{topic.difficulty} difficulty <b>&middot;</b> {topic.duration} min</span></div><div className="topic-mastery"><span>{topic.mastery}% mastery</span><div className="detail-track"><i style={{ width: `${topic.mastery}%` }}/></div></div><span className={`topic-status ${topic.done ? 'complete' : ''}`}>{topic.done ? 'Complete' : 'In progress'}</span></article>) : <p className="empty-topics">No topics yet. Add topics to plan your study sessions.</p>}</section>
        </> : <>
          <section className="subjects-title-row"><div><div className="eyebrow">YOUR STUDY LIBRARY</div><h1>My subjects</h1><p className="subheading">Keep every subject, topic, and exam date in one place.</p></div><button className="primary-button add-subject-button" onClick={() => setShowForm(true)}>+ &nbsp;Add subject</button></section>
          <div className="subjects-summary"><div><span>SUBJECTS</span><strong>{subjects.length}</strong></div><div><span>TOPICS IN PROGRESS</span><strong>{subjects.reduce((sum, item) => sum + item.topics.filter(t => !t.done).length, 0)}</strong></div><div><span>UPCOMING EXAMS</span><strong>{getUpcomingExamSubjects(subjects).length}</strong></div></div>
          <section className="subjects-grid">{subjects.map(subject => <article className="subject-card" key={subject.id}><div className="subject-card-top"><span className={`subject-emblem ${subject.color}`}><Icon name="book" size={20}/></span><span className="exam-pill"><Icon name="calendar" size={14}/>{formatExamDate(subject.exam)}</span></div><h2>{subject.name}</h2><p>{subject.topics.length} {subject.topics.length === 1 ? 'topic' : 'topics'} <b>&middot;</b> {subject.topics.filter(t => !t.done).length} to review</p><div className="subject-progress-line"><span>Overall progress</span><strong>{subject.progress}%</strong></div><div className="detail-track"><i style={{ width: `${subject.progress}%` }}/></div><button className="open-subject" onClick={() => setSelectedSubject(subject)}>View topics <Icon name="arrow" size={16}/></button></article>)}</section>
          <div className="subjects-tip"><span className="tip-icon"><Icon name="spark" size={16}/></span><span><strong>A little progress adds up.</strong> Your topics and exam dates help you keep your study plan focused.</span></div>
        </>}
      </div> : active === 'Settings' ? <div className="content settings-content">
        <section className="subjects-title-row settings-title"><div><div className="eyebrow">PERSONALIZE YOUR WORKSPACE</div><h1>Settings</h1><p className="subheading">Manage your profile, study goal, and saved data.</p></div></section>
        <form className="settings-form" onSubmit={saveSettings}>
          <div className="settings-grid">
            <section className="panel settings-panel"><div className="panel-heading"><div><h3>Profile</h3><p>Choose how your account appears in StudyPilot.</p></div><span className="settings-panel-icon"><Icon name="book" size={16}/></span></div>
              <label className="settings-field"><span>Student name <span className="optional-label">Optional</span></span><input type="text" value={settingsDraft.studentName} onChange={event => { setSettingsDraft(current => ({ ...current, studentName: event.target.value })); setSettingsMessage('') }} placeholder="Enter your name" maxLength="60"/></label>
              <label className="settings-field"><span>Course or branch <span className="optional-label">Optional</span></span><input type="text" value={settingsDraft.course} onChange={event => { setSettingsDraft(current => ({ ...current, course: event.target.value })); setSettingsMessage('') }} placeholder="e.g. Computer Science" maxLength="80"/></label>
            </section>
            <section className="panel settings-panel"><div className="panel-heading"><div><h3>Study preferences</h3><p>Set a daily target that feels manageable.</p></div><span className="settings-panel-icon goal"><Icon name="calendar" size={16}/></span></div>
              <label className="settings-field">Daily study goal<select value={settingsDraft.dailyStudyGoalMinutes} onChange={event => { setSettingsDraft(current => ({ ...current, dailyStudyGoalMinutes: Number(event.target.value) })); setSettingsMessage('') }}>{STUDY_GOAL_OPTIONS.map(minutes => <option key={minutes} value={minutes}>{formatStudyTime(minutes)}</option>)}</select></label>
              <p className="settings-help">This is your personal daily target. It is separate from the time window you choose when building a study plan.</p>
            </section>
          </div>
          <div className="settings-save-row"><span role="status">{settingsMessage}</span><button className="primary-button" type="submit">Save changes <Icon name="arrow" size={15}/></button></div>
        </form>
        <section className="panel settings-panel data-management"><div className="panel-heading"><div><h3>Data management</h3><p>Choose what to clear from this device.</p></div><span className="settings-panel-icon caution">!</span></div>
          <div className="data-action-row"><div><strong>Reset progress</strong><p>Keep your subjects and topics, but reset mastery and completion. This also clears all study sessions and tracked plans.</p></div><button type="button" className="danger-outline-button" onClick={() => setPendingDataAction('reset-progress')}>Reset progress</button></div>
          <div className="data-action-row"><div><strong>Clear all data</strong><p>Remove all subjects, topics, sessions, plans, profile details, and study preferences from this device.</p></div><button type="button" className="danger-outline-button filled" onClick={() => setPendingDataAction('clear-all')}>Clear all data</button></div>
        </section>
        <section className="panel settings-panel about-panel"><div className="panel-heading"><div><h3>About StudyPilot AI</h3><p>Your adaptive study planning workspace.</p></div><span className="settings-panel-icon"><Icon name="spark" size={16}/></span></div><p>StudyPilot AI helps you organize subjects, build focused study plans, and understand your learning progress.</p><span className="about-version">Version 0.0.0</span></section>
      </div> : <div className="content dashboard-content">
        <section className="welcome-row"><div><div className="eyebrow">YOUR {new Date().toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase()} OVERVIEW</div><h1>Your study overview <span className="wave">&#10022;</span></h1><p className="subheading">A little progress today goes a long way. Here&#39;s where things stand.</p></div><button className="secondary-button" onClick={() => setActive('Study planner')}><Icon name="calendar" size={17}/> View study plan</button></section>
        <section className="stats-grid dashboard-stats" aria-label="Study overview">
          <article className="stat-card"><div className="stat-top"><span>Total subjects</span><span className="stat-icon violet"><Icon name="book" size={15}/></span></div><div className="stat-value">{subjects.length}</div><small>In your study library</small></article>
          <article className="stat-card"><div className="stat-top"><span>Topics completed</span><span className="stat-icon green">&#10003;</span></div><div className="stat-value">{progressData.allTopics.filter(topic => topic.done).length}</div><small>Marked complete</small></article>
          <article className="stat-card"><div className="stat-top"><span>Total study time</span><span className="stat-icon violet">&#9719;</span></div><div className="stat-value time-stat-value">{formatStudyTime(progressData.totalStudyMinutes)}</div><small>From completed sessions</small></article>
          <article className="stat-card"><div className="stat-top"><span>Sessions completed</span><span className="stat-icon green">&#10003;</span></div><div className="stat-value">{progressData.completedSessions.length}</div><small>Across your study history</small></article>
        </section>
        <section className="recommendation dashboard-recommendation">
          <div className="recommend-copy">
            <div className="rec-label"><span className="spark-small"><Icon name="spark" size={14}/></span> TODAY&#39;S RECOMMENDED STUDY</div>
            {dashboardRecommendations.length ? <>
              <h2>Build confidence in<br/><em>{dashboardRecommendations[0].name}</em></h2>
              <p className="rec-intro">{dashboardRecommendations[0].subjectName} · {dashboardRecommendations[0].mastery}% mastery · {dashboardRecommendations[0].duration} min</p>
              <div className="rec-meta"><span className="priority"><i/> {dashboardRecommendations[0].score >= 65 ? 'High' : dashboardRecommendations[0].score >= 40 ? 'Medium' : 'Low'} priority</span></div>
              <button className="primary-button" onClick={() => setActive('Study planner')}>Open study plan <Icon name="arrow" size={17}/></button>
              {dashboardRecommendations.length > 1 && <div className="recommend-more"><strong>Also worth a look</strong>{dashboardRecommendations.slice(1).map(topic => <div key={`${topic.subjectId}-${topic.topicIndex}`}><span>{topic.name}<small>{topic.subjectName} · {topic.mastery}% mastery</small></span><b>{topic.score >= 65 ? 'High' : topic.score >= 40 ? 'Medium' : 'Low'}</b></div>)}</div>}
            </> : <><h2>Your study library is ready</h2><p className="rec-intro">Add an unfinished topic to get a recommendation based on mastery, difficulty, revision, and exam dates.</p><button className="primary-button" onClick={openSubjects}>Explore subjects <Icon name="arrow" size={17}/></button></>}
          </div>
          <div className="why-panel"><div className="why-heading">{dashboardRecommendations.length ? 'Why this topic?' : 'How recommendations work'}</div>
            {dashboardRecommendations.length ? dashboardRecommendations[0].reasons.slice(0, 3).map((reason, index) => <p key={reason}><span className={`reason-icon ${['urgent', 'mastery', 'review'][index]}`}>{index + 1}</span><span><strong>{reason}</strong><small>{dashboardRecommendations[0].subjectName} · {dashboardRecommendations[0].mastery}% mastery</small></span></p>) : <p><span className="reason-icon mastery">i</span><span><strong>Based on your data</strong><small>Priority uses exam timing, mastery, difficulty, and study dates.</small></span></p>}
            <div className="rec-trust">Recommendations update with your study progress</div>
          </div>
        </section>
        <div className="lower-grid dashboard-lower-grid">
          <section className="panel plan-panel"><div className="panel-heading"><div><h3>Today&#39;s study plan</h3><p>{dashboardPlan.length ? 'Sessions in your currently tracked plan.' : 'No tracked plan yet.'}</p></div><button className="text-link" onClick={() => setActive('Study planner')}>{dashboardPlan.length ? 'See plan' : 'Build a plan'} <Icon name="arrow" size={15}/></button></div>
            {dashboardPlan.length ? <div className="dashboard-list">{dashboardPlan.slice(0, 4).map(session => <article className="dashboard-plan-row" key={session.id}><span className={`dashboard-dot ${session.status}`}/><div className="dashboard-row-copy"><strong>{session.topicName}</strong><small>{session.subjectName} · {session.duration} min</small></div><span className={`dashboard-status ${session.status.replace(' ', '-')}`}>{session.status === 'in progress' ? 'In progress' : session.status === 'completed' ? 'Completed' : 'Planned'}</span></article>)}{dashboardPlan.length > 4 && <button className="text-link dashboard-more-link" onClick={() => setActive('Study planner')}>View {dashboardPlan.length - 4} more sessions <Icon name="arrow" size={14}/></button>}</div> : <div className="dashboard-empty"><p>Generate a plan from your current topics and available study time.</p><button className="primary-button" onClick={() => setActive('Study planner')}>Go to Study Planner <Icon name="arrow" size={15}/></button></div>}
          </section>
          <section className="panel progress-panel"><div className="panel-heading"><div><h3>Subject progress</h3><p>Mastery calculated from your topics</p></div></div>
            {progressData.subjectsProgress.length ? <div className="subject-progress">{progressData.subjectsProgress.map(subject => <div className="dashboard-subject-progress" key={subject.id}><div className="subject-head"><span className={`subject-dot ${subject.color || 'indigo'}`}/>{subject.name}<span className="percent">{subject.topicCount ? `${subject.mastery}%` : '—'}</span></div><div className="progress-track"><i className={subject.color || 'indigo'} style={{ width: `${subject.mastery}%` }}/></div></div>)}</div> : <p className="dashboard-empty-copy">Add a subject to see mastery progress.</p>}
            <button className="all-subjects" onClick={openSubjects}>View all subjects <Icon name="arrow" size={15}/></button>
          </section>
          <section className="panel dashboard-exams-panel"><div className="panel-heading"><div><h3>Upcoming exams</h3><p>Nearest dates first</p></div><Icon name="calendar" size={17}/></div>
            {upcomingExams.length ? <div className="dashboard-list">{upcomingExams.map(subject => <article className="dashboard-exam-row" key={subject.id}><span className={`exam-urgency ${subject.daysUntil <= 3 ? 'urgent' : subject.daysUntil <= 7 ? 'soon' : ''}`}>{subject.daysUntil === 0 ? 'Today' : subject.daysUntil === 1 ? 'Tomorrow' : `${subject.daysUntil} days`}</span><div className="dashboard-row-copy"><strong>{subject.name}</strong><small>{formatExamDate(subject.exam)}</small></div></article>)}</div> : <p className="dashboard-empty-copy">No upcoming exams with a valid date. Add an exam date in My Subjects to see it here.</p>}
          </section>
          <section className="panel dashboard-activity-panel"><div className="panel-heading"><div><h3>Recent activity</h3><p>Your latest completed study sessions</p></div><span className="activity-key"><i/> Completed</span></div>
            {recentActivity.length ? <div className="dashboard-list">{recentActivity.map(session => <article className="dashboard-activity-row" key={session.id}><span className="dashboard-dot completed"/><div className="dashboard-row-copy"><strong>{session.topicName}</strong><small>{session.subjectName} · {formatStudyTime(Number(session.actualDuration) || 0)} actual</small></div><time dateTime={session.completedDate.toISOString()}>{session.completedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</time></article>)}</div> : <p className="dashboard-empty-copy">Completed sessions with a recorded date will show up here.</p>}
          </section>
        </div>
        <footer>Small steps, steady progress.</footer>
      </div>}
    </main>
    {sessionToComplete && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setSessionToComplete(null) }}><section className="subject-modal" role="dialog" aria-modal="true" aria-labelledby="session-complete-title"><button type="button" className="modal-close" aria-label="Close completion form" onClick={() => setSessionToComplete(null)}>&times;</button><div className="eyebrow">SESSION CHECK-IN</div><h2 id="session-complete-title">How did your study go?</h2><p>Record your actual time and update mastery to guide your next study plan.</p><form onSubmit={completeSession}><label>Mastery after this session ({completionMastery}%)<input type="range" min="0" max="100" value={completionMastery} onChange={event => setCompletionMastery(Number(event.target.value))}/></label><label>Actual study time (minutes)<input type="number" min="1" max="1440" value={actualMinutes} onChange={event => setActualMinutes(event.target.value)} required/></label><label className="topic-complete-field"><input type="checkbox" checked={markTopicComplete} onChange={event => setMarkTopicComplete(event.target.checked)}/> Mark this topic as completed</label><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setSessionToComplete(null)}>Cancel</button><button type="submit" className="primary-button">Save session</button></div></form></section></div>}
    {pendingDataAction && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setPendingDataAction('') }}><section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="data-confirm-title"><div className="settings-panel-icon caution">!</div><h2 id="data-confirm-title">{pendingDataAction === 'reset-progress' ? 'Reset your study progress?' : 'Clear all StudyPilot data?'}</h2>{pendingDataAction === 'reset-progress' ? <><p>This will reset every topic to 0% mastery, mark it incomplete, clear its last studied date, and remove all planned, in-progress, completed, and skipped sessions and tracked plans.</p><p>Your subjects, topic names, exam dates, difficulty, durations, profile, and study preferences will stay saved.</p></> : <><p>This will remove all subjects, topics, exams, session history, tracked plans, profile details, and study preferences from this device.</p><p>Your library will stay empty after refresh. Default preferences will be used if you return to Settings.</p></>}<div className="confirm-actions"><button type="button" className="secondary-button" onClick={() => setPendingDataAction('')}>Cancel</button><button type="button" className="danger-confirm-button" onClick={confirmDataAction}>{pendingDataAction === 'reset-progress' ? 'Reset progress' : 'Clear all data'}</button></div></section></div>}
    {showForm && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closeForm() }}><section className="subject-modal" role="dialog" aria-modal="true" aria-labelledby="subject-form-title"><button className="modal-close" aria-label="Close form" onClick={closeForm}>&times;</button><div className="eyebrow">BUILD YOUR STUDY LIBRARY</div><h2 id="subject-form-title">{selectedSubject ? `Add a topic to ${selectedSubject.name}` : "Add a subject"}</h2><p>{selectedSubject ? "Set a few details to make this topic part of your study plan." : "Start with a subject name and exam date. You can add topics next."}</p><form onSubmit={addSubject}><label>{selectedSubject ? "Topic name" : "Subject name"}<input autoFocus value={subjectName} onChange={event => setSubjectName(event.target.value)} placeholder={selectedSubject ? "e.g. Cell Biology" : "e.g. Biology"} required/></label>{selectedSubject ? <div className="topic-form-grid"><label>Difficulty<select value={topicDifficulty} onChange={event => setTopicDifficulty(event.target.value)}><option>Easy</option><option>Medium</option><option>Hard</option></select></label><label>Study duration (minutes)<input type="number" min="5" max="300" step="5" value={topicDuration} onChange={event => setTopicDuration(event.target.value)} required/></label><label>Mastery (%)<input type="number" min="0" max="100" value={topicMastery} onChange={event => setTopicMastery(event.target.value)} required/></label><label className="topic-complete-field"><input type="checkbox" checked={topicDone} onChange={event => setTopicDone(event.target.checked)}/> Mark as completed</label></div> : <label>Exam date <span className="optional-label">Optional</span><input type="date" value={examDate} onChange={event => setExamDate(event.target.value)}/></label>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={closeForm}>Cancel</button><button type="submit" className="primary-button">{selectedSubject ? "Add topic" : "Add subject"}</button></div></form></section></div>}
  </div>
}
export default App


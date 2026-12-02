import { delay } from './client'
import { reports } from '@/mocks/reports'
import { reviews } from '@/mocks/reviews'

// Start after the highest seeded id, so new reports never reuse one.
let nextId = Math.max(0, ...reports.map((r) => r.id)) + 1

// type: 'movie' | 'review'; targetId: the movie or review id
export const submitReport = ({ type, targetId, reason, details = '', reporter }) => {
  if (!reason) return Promise.reject(new Error('Please choose a reason.'))
  const report = { id: nextId++, type, targetId, reason, details: details.trim(), reporter, status: 'open', createdAt: new Date().toISOString() }
  reports.push(report)
  return delay({ ...report })
}

// For the Moderation page. Reported reviews are joined in, so the page gets
// `excerpt` (the review text) and `reviewAuthor` from the real review.
export const getReports = () =>
  delay(
    reports.map((r) => {
      const review = r.type === 'review' ? reviews.find((x) => x.id === r.targetId) : null
      return { ...r, excerpt: review?.text ?? r.excerpt, reviewAuthor: review?.username ?? r.reviewAuthor }
    }),
  )

// What each moderator action does to the report's status.
const ACTION_STATUS = { dismiss: 'dismissed', hide: 'hidden', suspend: 'suspended' }
export const REPORT_ACTIONS = Object.keys(ACTION_STATUS)

// action: 'dismiss' | 'hide' | 'suspend'; a note is always required.
// For now this only records the decision on the report. Hiding the review and
// suspending the user will be connected to the reviews and users data later.
export const resolveReport = (id, { action, note }) => {
  const report = reports.find((r) => r.id === id)
  if (!report) return Promise.reject(new Error('Report not found.'))
  if (report.status !== 'open') return Promise.reject(new Error('This report was already resolved.'))
  if (!ACTION_STATUS[action]) return Promise.reject(new Error('Unknown action.'))
  if (!note || !note.trim()) return Promise.reject(new Error('Please add a note.'))
  report.status = ACTION_STATUS[action]
  report.resolution = action
  report.note = note.trim()
  report.resolvedAt = new Date().toISOString()
  return delay({ ...report })
}
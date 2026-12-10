import { delay, http } from './client'
import { reports } from '@/mocks/reports'
import { reviews } from '@/mocks/reviews'

// Report a review. `reason` is one of REPORT_REASONS' values; `details` is optional text.
// The backend only has reports for reviews, and one report per person per review (409 CONFLICT).
export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam' },
  { value: 'abuse', label: 'Abuse or harassment' },
  { value: 'spoiler_not_tagged', label: 'Spoiler not tagged' },
  { value: 'other', label: 'Other' },
]

export const submitReport = async ({ reviewId, reason, details = '' }) => {
  const body = { reason }
  if (details.trim()) body.details = details.trim()
  return (await http.post(`/reviews/${reviewId}/report`, body)).data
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
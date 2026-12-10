import { http } from './client'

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

// ---- Moderation page ----
// The backend sends {id, status, reason, details, createdAt, reportCount, review: {id, body, isHidden},
// author: {id, username, accountAgeDays}, reporter: {id, username}}.
// The queue uses {id, type, targetId, reason, details, reporter, status, createdAt, excerpt, reviewAuthor}.
const reasonLabel = (code) => REPORT_REASONS.find((r) => r.value === code)?.label ?? code

const toReport = (r) => ({
  id: r.id,
  type: 'review',
  targetId: r.review?.id ?? null,
  reason: reasonLabel(r.reason),
  details: r.details ?? '',
  reporter: r.reporter?.username ?? 'unknown',
  status: r.status, // open | dismissed | actioned
  createdAt: r.createdAt,
  excerpt: r.review?.body ?? '',
  reviewAuthor: r.author?.username ?? '',
  reportCount: r.reportCount,
})

// Reports that still need a decision, newest first.
export const getReports = async () => (await http.get('/mod/reports', { params: { status: 'open' } })).data.reports.map(toReport)

// What a moderator can do to a report. A note is always required.
export const REPORT_ACTIONS = ['dismiss', 'hide', 'suspend']

// action: 'dismiss' | 'hide' (hides the review) | 'suspend' (suspends the review's author).
// Resolves to {id, status, action}. hide and suspend also settle every other open report on that review.
export const resolveReport = async (id, { action, note }) => {
  const { data } = await http.post(`/mod/reports/${id}/action`, { action, note: note.trim() })
  return data
}

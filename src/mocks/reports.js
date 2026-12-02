// Submitted reports. The reports API adds to it.
// Shape: { id, type: 'movie' | 'review', targetId, reason, details, reporter, status, createdAt }
// For type 'review', targetId is a review id from mocks/reviews. The API joins the review's
// text and author onto each report, so they are not copied here.
// After a moderator acts, the API also sets: resolution, note, resolvedAt.
// status: 'open' | 'dismissed' | 'hidden' | 'suspended'
export const reports = [
  { id: 1, type: 'review', targetId: 11, reason: 'Spam/Bot Network', details: '', reporter: 'Loreine', status: 'open', createdAt: '2026-11-26T12:00:00Z' },
  { id: 2, type: 'review', targetId: 17, reason: 'Harassment/Toxicity', details: '', reporter: 'cinephile99', status: 'open', createdAt: '2026-11-28T12:00:00Z' },
]
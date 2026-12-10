import { http } from './client'

export const SUSPICION_ACTIONS = ['confirm', 'dismiss']

// The backend sends a case: {id, tmdbId, title, year, status, score, zScore, ratingCount, signals, daily, ratings, note, ...}
//   signals: {spike, extreme, new, linked}, each {value, points}
//   daily:   [{date, count}], oldest first
//   ratings: [{ratingId, userId, username, score, createdAt, accountAgeDays}]
// The dashboard wants one row per movie: id is the MOVIE id, signals are sentences, and the account age is text.
const percent = (value) => `${Math.round(value * 100)}%`

// One sentence for each signal that added to the score, the strongest first.
const SIGNAL_TEXT = {
  spike: (v) => `Sudden spike in ratings (z-score ${v.toFixed(1)})`,
  extreme: (v) => `${percent(v)} of the ratings are 1 or 5 stars`,
  new: (v) => `${percent(v)} of the ratings come from accounts under 7 days old`,
  linked: (v) => `${percent(v)} of the raters share a device or network`,
}

const signalSentences = (signals) =>
  Object.entries(signals ?? {})
    .filter(([name, s]) => s.points > 0 && SIGNAL_TEXT[name])
    .sort((a, b) => b[1].points - a[1].points)
    .map(([name, s]) => SIGNAL_TEXT[name](s.value))

const ageText = (days) => {
  if (days === null || days === undefined) return 'unknown'
  if (days < 1) return 'under 1 day'
  if (days < 60) return `${days} day${days === 1 ? '' : 's'}`
  const months = Math.floor(days / 30)
  return months < 24 ? `${months} months` : `${Math.floor(days / 365)} years`
}

const toRow = (c) => ({
  id: c.tmdbId,
  caseId: c.id,
  title: c.title ?? `Movie #${c.tmdbId}`,
  year: c.year ?? '',
  status: c.status,
  score: c.score,
  note: c.note,
  signals: signalSentences(c.signals),
  daily: c.daily ?? [],
  ratings: (c.ratings ?? []).map((r) => ({
    reviewId: r.ratingId,
    user: r.username ?? `user #${r.userId}`,
    stars: r.score,
    date: (r.createdAt ?? '').slice(0, 10),
    accountAge: ageText(r.accountAgeDays),
  })),
})

// Movies whose ratings the detector quarantined and that still need a decision, highest score first.
export const getFlaggedMovies = async () => (await http.get('/mod/suspicion', { params: { status: 'open' } })).data.cases.map(toRow)

// id is the movie id. confirm removes the quarantined ratings for good; dismiss puts them back.
export const resolveFlag = async (id, { action, note }) =>
  toRow((await http.post(`/mod/suspicion/${Number(id)}/decision`, { decision: action, note: note.trim() })).data)

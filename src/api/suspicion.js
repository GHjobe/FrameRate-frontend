import { delay } from './client'
import { movies } from '@/mocks/movies'
import { flaggedMovies } from '@/mocks/suspicion'

const ACTION_STATUS = { confirm: 'confirmed', dismiss: 'dismissed' }
export const SUSPICION_ACTIONS = Object.keys(ACTION_STATUS)

// A flag joined with its movie, copied so callers can't mutate the mock.
// `id` is the movie id, which is what the dashboard uses.
const toRow = (flag, movie) => ({
  ...flag,
  id: movie.id,
  title: movie.title,
  year: movie.year,
  signals: [...flag.signals],
  daily: flag.daily.map((d) => ({ ...d })),
  ratings: flag.ratings.map((r) => ({ ...r })),
})

export const getFlaggedMovies = () =>
  delay(
    flaggedMovies
      .map((f) => {
        const movie = movies.find((m) => m.id === f.movieId)
        return movie ? toRow(f, movie) : null // skip flags pointing at a movie that doesn't exist
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score),
  )

// id is the movie id.
export const resolveFlag = (id, { action, note }) => {
  const flag = flaggedMovies.find((f) => f.movieId === Number(id))
  const movie = movies.find((m) => m.id === Number(id))
  if (!flag || !movie) return Promise.reject(new Error('Flagged movie not found.'))
  if (flag.status !== 'open') return Promise.reject(new Error('This flag was already resolved.'))
  if (!ACTION_STATUS[action]) return Promise.reject(new Error('Unknown action.'))
  if (!note || !note.trim()) return Promise.reject(new Error('Please add a note.'))
  flag.status = ACTION_STATUS[action]
  flag.note = note.trim()
  flag.resolvedAt = new Date().toISOString()
  return delay(toRow(flag, movie))
}
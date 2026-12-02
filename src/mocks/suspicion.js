import { reviews } from '@/mocks/reviews'

// Shape: { movieId, score (0-100), status, signals[], daily[], ratings[] }
//   status: 'open' | 'confirmed' | 'dismissed'
//   daily:   { date, count }, oldest first (synthetic: the reviews mock is too small for a real spike)
//   ratings: built from mocks/reviews, so users, stars and dates always match the real reviews
// Title and year come from mocks/movies, so they are not repeated here.
// After a moderator decides, the API also sets: note, resolvedAt.

const START = new Date('2026-11-17')
const daily = (counts) =>
  counts.map((count, i) => {
    const d = new Date(START)
    d.setDate(d.getDate() + i)
    return { date: d.toISOString().slice(0, 10), count }
  })

const ratingsFrom = (ids) =>
  reviews
    .filter((r) => ids.includes(r.id))
    .map((r) => ({ reviewId: r.id, user: r.username, stars: r.rating, date: r.createdAt, accountAge: r.accountAge ?? 'unknown' }))

export const flaggedMovies = [
  {
    movieId: 1, // Inception
    score: 92,
    status: 'open',
    signals: ['Sudden spike in reviews', 'Unusually high number of 1 and 5-star ratings', 'Many reviews from brand-new accounts'],
    daily: daily([6, 4, 7, 5, 6, 8, 5, 41, 88, 76, 52, 19, 9, 7]),
    ratings: ratingsFrom([10, 11, 12, 13]),
  },
  {
    movieId: 3, // The Dark Knight
    score: 65,
    status: 'open',
    signals: ['Unusually high number of 1 and 5-star ratings', 'Many ratings posted within the same hour'],
    daily: daily([3, 2, 4, 3, 2, 3, 4, 3, 12, 18, 9, 5, 4, 3]),
    ratings: ratingsFrom([14, 15, 16, 17]),
  },
]
import { http } from './client'

// Every status a watchlist item can have, in tab order. `value` is what the pages use.
export const WATCHLIST_STATUSES = [
  { value: 'plan', label: 'Plan to Watch' },
  { value: 'watched', label: 'Watched' },
  { value: 'hold', label: 'On Hold' },
  { value: 'dropped', label: 'Dropped' },
]

// The pages say 'hold', the backend says 'on_hold'.
const toBackend = (status) => (status === 'hold' ? 'on_hold' : status)
const toPage = (status) => (status === 'on_hold' ? 'hold' : status)

// Backend item: {tmdb_id, title, poster_path, movie, status, added_at, updated_at}
// Page item:    {movieId, status, dateAdded, movie}
const toItem = (i) => ({
  movieId: i.tmdb_id,
  status: toPage(i.status),
  dateAdded: i.added_at.slice(0, 10),
  movie: i.movie,
})

export const getWatchlist = async () => (await http.get('/watchlist')).data.items.map(toItem)

export const updateWatchlistStatus = async (movieId, status) =>
  toItem((await http.put(`/watchlist/${movieId}`, { status: toBackend(status) })).data)

export const removeFromWatchlist = async (movieId) => {
  await http.delete(`/watchlist/${movieId}`)
  return true
}

export const addToWatchlist = async (movieId, status = 'plan') =>
  toItem((await http.put(`/watchlist/${movieId}`, { status: toBackend(status) })).data)
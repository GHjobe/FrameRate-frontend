import { http } from './client'
import { posterUrl } from '@/utils/images'

// Movies from the backend arrive in the shape the pages use: {id, title, year, runtime, synopsis,
// poster, backdrop, genres, score, ratings}. Lists come as {results, page, totalPages, ...}.

export const getGenres = async () => (await http.get('/genres')).data.genres.map((g) => g.name)

// The Home page asks for popular movies three times at once (hero, row, recommended).
// Share one request for 30 seconds instead of sending three.
let popular = null
export const getPopular = () => {
  if (!popular || Date.now() - popular.time > 30000) {
    const promise = http.get('/movies/popular').then((res) => res.data.results)
    popular = { time: Date.now(), promise }
    promise.catch(() => {
      popular = null // do not remember a failure
    })
  }
  return popular.promise
}

// Movies of one genre, most popular first. `genre` is a name from getGenres(), like "Crime".
// Pages start at 1. Resolves to {movies, page, totalPages}.
export const discoverByGenre = async (genre, page = 1) => {
  const { data } = await http.get('/movies/discover', { params: { genre, page } })
  return { movies: data.results, page: data.page, totalPages: data.totalPages }
}

// The hero carousel: the first few popular movies that have a backdrop.
export const getFeatured = async () => (await getPopular()).filter((m) => m.backdrop).slice(0, 3)

// FrameRate's own ranking. While nobody has rated anything, show TMDB's best rated movies instead,
// so the row is not empty. Remove the fallback once there is enough rating data.
export const getTopRated = async () => {
  const { data } = await http.get('/movies/top-rated')
  if (data.length) return data
  return (await http.get('/movies/discover', { params: { sort: 'top_rated' } })).data.results
}

// One page of FrameRate's ranking for the "see all" page: {movies, hasMore, fallback}.
// A page shorter than perPage is the last one. While nobody has rated anything, TMDB's best rated
// movies are shown instead (fallback = true), like the Home page row does.
export const getTopRatedPage = async (page = 1, perPage = 20) => {
  const { data } = await http.get('/movies/top-rated', { params: { page, per_page: perPage } })
  if (data.length || page > 1) return { movies: data, hasMore: data.length === perPage, fallback: false }
  const res = (await http.get('/movies/discover', { params: { sort: 'top_rated', page } })).data
  return { movies: res.results, hasMore: res.page < res.totalPages, fallback: true }
}

// GET /api/recommendations sends {items: [{tmdb_id, title, year, genres, poster_path, predicted_score, reason}]}.
// predicted_score is a star rating from 1 to 5 (or null). reason is a code, shown here as a sentence.
const REASONS = {
  collaborative: 'Because people with similar taste liked it',
  genre_match: 'Matches the genres you like',
  popular: 'Popular with the FrameRate community',
}

const toRecommendation = (r) => ({
  id: r.tmdb_id,
  title: r.title,
  year: r.year,
  genres: r.genres ?? [],
  poster: posterUrl(r.poster_path),
  synopsis: '',
  match: typeof r.predicted_score === 'number' ? Math.round(r.predicted_score * 20) : null, // 4.5 stars = 90%
  reason:
    (REASONS[r.reason] ?? 'Picked for you') +
    (r.matched_genres?.length ? ` · Matches your genres: ${r.matched_genres.join(', ')}` : ''),
})

// Personal picks, best match first. Needs a login.
export const getForYou = async (limit = 10) => {
  const { data } = await http.get('/recommendations', { params: { limit } })
  return data.items.map(toRecommendation)
}

// The "Recommended for You" row on Home. Personal picks when logged in, otherwise (or when there are
// none yet) the popular movies.
export const getRecommended = async (loggedIn = false) => {
  if (loggedIn) {
    try {
      const picks = await getForYou(5)
      if (picks.length) return picks
    } catch {
      // fall through to popular
    }
  }
  return (await getPopular()).slice(0, 5)
}

export const searchMovies = async (query) => {
  const q = query.trim()
  if (!q) return []
  try {
    return (await http.get('/movies/search', { params: { q } })).data.results
  } catch {
    return [] // the page has no error state yet, so show "no results"
  }
}

export const getSimilarMovies = async (id) => (await http.get(`/movies/${Number(id)}/similar`)).data.results.slice(0, 4)

// One movie with the "where to watch" lists added, for a region (a 2-letter country code, PH by default).
// Returns null when TMDB has no such movie.
export const getMovie = async (id, region = 'PH') => {
  const movieId = Number(id)
  try {
    const [{ data: movie }, watch] = await Promise.all([
      http.get(`/movies/${movieId}`),
      http.get(`/movies/${movieId}/watch`, { params: { region } }).catch(() => null),
    ])
    const names = (list) => (list ?? []).map((p) => p.name)
    const w = watch?.data
    return {
      ...movie,
      providers: w ? { stream: names(w.stream), rent: names(w.rent), buy: names(w.buy), other: names(w.other) } : undefined,
    }
  } catch (e) {
    if (e.code === 'MOVIE_NOT_FOUND') return null
    throw e
  }
}

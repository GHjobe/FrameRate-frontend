// Some backend lists (recommendations, Watch Together) send TMDB's poster_path, like "/abc123.jpg",
// instead of a full address. Turn it into the same kind of URL the movie pages use.
const TMDB_IMAGES = 'https://image.tmdb.org/t/p'

export const posterUrl = (path, size = 'w500') => (path ? `${TMDB_IMAGES}/${size}${path}` : '')

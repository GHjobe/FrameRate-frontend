import { http } from './client'

// Backend item: {id, rating_id, tmdb_id, user_id, username, score, body, contains_spoiler,
//                helpful_count, not_helpful_count, user_vote, created_at, ...}
// `id` is null for someone who only rated and wrote no text.
// Page item:     {id, ratingId, movieId, userId, username, avatar, rating, text, spoiler,
//                 helpful, myVote, createdAt}
// `myVote` is true when the signed-in user marked it helpful, otherwise null (or false).
const toReview = (r) => ({
  id: r.id,
  ratingId: r.rating_id,
  movieId: r.tmdb_id,
  userId: r.user_id,
  username: r.username,
  avatar: '',
  rating: r.score,
  text: r.body ?? '',
  spoiler: Boolean(r.contains_spoiler),
  helpful: r.helpful_count ?? 0,
  myVote: r.user_vote ?? null,
  createdAt: r.created_at,
})

// Everything people said about a movie: text reviews first (best first), then ratings with no text.
export const getReviews = async (movieId) => (await http.get(`/movies/${Number(movieId)}/reviews`)).data.map(toReview)

// The star rating. This also updates the movie's score.
export const saveRating = async (movieId, score) => {
  await http.put(`/movies/${Number(movieId)}/rating`, { score })
  return true
}

// Removes the rating and the review text that belongs to it.
export const removeRating = async (movieId) => {
  await http.delete(`/movies/${Number(movieId)}/rating`)
  return true
}

// The backend wants the movie rated first, so call saveRating() before addReview().
export const addReview = async ({ movieId, text, spoiler = false }) =>
  toReview((await http.post(`/movies/${Number(movieId)}/reviews`, { body: text, contains_spoiler: spoiler })).data)

export const updateReview = async (id, { text, spoiler }) =>
  toReview((await http.put(`/reviews/${id}`, { body: text, contains_spoiler: spoiler })).data)

export const deleteReview = async (id) => {
  await http.delete(`/reviews/${id}`)
  return true
}

// Marks the review helpful, or takes the vote back when it was already marked.
export const toggleHelpful = async (review) => {
  const { data } =
    review.myVote === true
      ? await http.delete(`/reviews/${review.id}/vote`)
      : await http.post(`/reviews/${review.id}/vote`, { is_helpful: true })
  return toReview(data)
}

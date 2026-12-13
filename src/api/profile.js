import { http } from './client'

// GET /api/users/me/profile sends {username, joined, counts, favorites, ratings, reviews}.
//   favorites: [movie]   ratings: [{movie, score, date}]   reviews: [{movie, text, date}]
// That is already the shape the Profile page uses.
export async function getProfileActivity() {
  const { data } = await http.get('/users/me/profile')
  return { joined: data.joined, favorites: data.favorites, ratings: data.ratings, reviews: data.reviews }
}

// The ids of the signed-in user's favorite movies (the movie page uses it to fill the heart).
export const getFavoriteIds = async () => (await getProfileActivity()).favorites.map((m) => m.id)

export const addFavorite = async (movieId) => {
  await http.post(`/favorites/${Number(movieId)}`)
  return true
}

export const removeFavorite = async (movieId) => {
  await http.delete(`/favorites/${Number(movieId)}`)
  return true
}

// PUT /api/users/me changes the username and/or the password. Send only what changes:
//   { username }   and/or   { currentPassword, newPassword }
// Resolves to the updated user. Rejects with an ApiError whose fields name the inputs to mark
// (username, currentPassword, newPassword).
export async function updateAccount(changes) {
  const { data } = await http.put('/users/me', changes)
  return data
}

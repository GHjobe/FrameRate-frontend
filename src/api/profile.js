import { getMovies } from '@/api/movies'
import { profileMock } from '@/mocks/profile'


const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms))

export async function getProfileActivity() {
  await delay()
  const movies = (await getMovies()) ?? []
  const at = (position) => movies[position]
  const join = (rows) => rows.map((r) => ({ ...r, movie: at(r.position) })).filter((r) => r.movie)


  return {
    joined: profileMock.joined,
    favorites: profileMock.favoritePositions.map(at).filter(Boolean),
    ratings: join(profileMock.ratings),
    reviews: join(profileMock.reviews),
  }
}

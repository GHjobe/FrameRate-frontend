import { http } from './client'
import { posterUrl } from '@/utils/images'

// The backend has no "party": it only compares users and ranks movies for a list of user ids.
// So each user's friends are kept in this browser (localStorage, one key per user), and every call
// below sends the member ids to the backend.
//
// `me` is the signed-in user, {id, username}. A member is {id, username, isYou}.

export const MAX_MEMBERS = 5 // You + up to 4 friends (the backend allows 8)

const KEY = 'framerate_party'

function read(me) {
  try {
    const data = JSON.parse(localStorage.getItem(`${KEY}:${me.username}`))
    return {
      friends: Array.isArray(data?.friends) ? data.friends : [],
      queues: data?.queues && typeof data.queues === 'object' ? data.queues : {},
    }
  } catch {
    return { friends: [], queues: {} }
  }
}

function write(me, data) {
  try {
    localStorage.setItem(`${KEY}:${me.username}`, JSON.stringify(data))
  } catch {
    // blocked storage: the party just will not be remembered
  }
}

const membersOf = (me) => [
  { id: me.id, username: me.username, isYou: true },
  ...read(me).friends.map((f) => ({ id: f.id, username: f.username, isYou: false })),
]

// The movies this party put in its group queue, remembered per party (the same people in any order).
const partyKey = (members) => members.map((m) => m.id).sort((a, b) => a - b).join('-')

export const getParty = async (me) => membersOf(me)

// One number for the party: the average of how well each friend's taste matches yours.
// `shared` is the smallest number of movies you have in common with any one friend.
// percent is null when nobody has rated at least 5 of the same movies as you yet.
export async function getCompatibility(me) {
  const friends = membersOf(me).filter((m) => !m.isYou)
  if (!friends.length) return { percent: null, shared: 0 }
  const results = await Promise.all(friends.map((f) => http.get(`/compatibility/${f.id}`).then((res) => res.data)))
  const scored = results.filter((r) => r.enough_shared && typeof r.percentage === 'number')
  const percent = scored.length ? Math.round(scored.reduce((sum, r) => sum + r.percentage, 0) / scored.length) : null
  return { percent, shared: Math.min(...results.map((r) => r.shared_count)) }
}

// Movies none of you has rated, best first. "Least misery": a movie is only as good as its unhappiest member.
// A member's percent is their predicted rating (1 to 5 stars) times 20.
export async function getRecommendations(me) {
  const members = membersOf(me)
  if (members.length < 2) return []
  const { data } = await http.post('/watch-together', {
    user_ids: members.map((m) => m.id),
    strategy: 'least_misery',
  })
  const queued = read(me).queues[partyKey(members)] ?? []
  return data.items.map((item, i) => ({
    rank: i + 1,
    movie: {
      id: item.tmdb_id,
      title: item.title,
      year: item.year,
      genres: item.genres ?? [],
      poster: posterUrl(item.poster_path),
      synopsis: '',
    },
    matches: item.member_scores.map((s) => ({
      username: s.username,
      isYou: s.user_id === me.id,
      percent: Math.round(s.predicted_score * 20),
    })),
    average: item.group_score * 20,
    inQueue: queued.includes(item.tmdb_id),
  }))
}

// Add a friend by username. Rejects with an Error whose message the dialog shows.
export async function addFriend(name, me) {
  const wanted = String(name ?? '').trim()
  if (!wanted) throw new Error('Enter a username.')
  const { data: found } = await http.get('/users/lookup', { params: { username: wanted } })
  if (found.id === me.id) throw new Error('You are already in your party.')
  const saved = read(me)
  if (saved.friends.some((f) => f.id === found.id)) throw new Error(`${found.username} is already in your party.`)
  if (saved.friends.length + 1 >= MAX_MEMBERS) throw new Error('Your party is full.')
  saved.friends.push({ id: found.id, username: found.username })
  write(me, saved)
  return { id: found.id, username: found.username, isYou: false }
}

// Puts the movie on every member's watchlist as "Plan to Watch" (the backend skips members who already have it).
export async function addToGroupQueue(movieId, me) {
  const members = membersOf(me)
  await http.post('/watch-together/queue', { user_ids: members.map((m) => m.id), tmdb_id: Number(movieId) })
  const saved = read(me)
  const key = partyKey(members)
  const queue = saved.queues[key] ?? []
  if (!queue.includes(Number(movieId))) queue.push(Number(movieId))
  saved.queues[key] = queue
  write(me, saved)
  return true
}

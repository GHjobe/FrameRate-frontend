import { http } from './client'

// The backend sends {id, username, email, role, emailVerified, onboardingCompleted}.
// The pages also read isNew: a first login goes to onboarding.
const toUser = (u) => ({ ...u, isNew: u.onboardingCompleted === false })

export const login = async (identifier, password) => {
  const { data } = await http.post('/auth/login', { identifier, password })
  return toUser(data)
}

export const register = async ({ username, email, password }) => {
  await http.post('/auth/register', { username: username.trim(), email: email.trim(), password })
  // The backend signs a new user in. The page sends them to the log in form instead, so end that session.
  await http.post('/auth/logout').catch(() => {})
  return { ok: true }
}

export const logout = () => http.post('/auth/logout')

export const getCurrentUser = async () => toUser((await http.get('/auth/me')).data)

// The link in the verification email opens /verify?token=..., and that page sends the token here.
// Works without a login. Returns the user, now with emailVerified true.
export const verifyEmail = async (token) => toUser((await http.post('/auth/verify', { token })).data)

// Asks for a new verification link. Resolves to {sent, message}.
// Rejects with code RATE_LIMITED (429) when asked again within a minute.
export const resendVerification = async () => (await http.post('/auth/resend')).data


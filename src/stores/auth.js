import { defineStore } from 'pinia'
import { getCurrentUser, logout as logoutRequest } from '@/api/auth'
import { useLocaleStore } from '@/stores/locale'
import { usePreferencesStore } from '@/stores/preferences'

// Remembers that this browser logged in, so a first-time visitor skips the /auth/me call
// (no 401 in the console).
const HINT = 'fr_signed_in'

/**
 * Who is logged in. role: 'guest' | 'user' | 'moderator' | 'admin'
 *
 * The real login is setUser(), with the user the backend returned. restore() runs once at startup.
 * On login, this user's own language and preferences are loaded (preferences come from the backend).
 * On logout, both are cleared, so the next person never sees them.
 */
export const useAuthStore = defineStore('auth', {
  state: () => ({
    role: 'guest',
    user: null,
  }),
  getters: {
    isLoggedIn: (s) => s.role !== 'guest',
    isModerator: (s) => s.role === 'moderator' || s.role === 'admin',
  },
  actions: {
    setUser(user) {
      this.role = user.role
      this.user = { id: user.id, username: user.username, email: user.email, emailVerified: user.emailVerified }
      localStorage.setItem(HINT, '1')
      useLocaleStore().loadForUser(this.user.username)
      // Returns the promise for the saved preferences, so restore() can wait for them.
      return usePreferencesStore().loadForUser(this.user.username)
    },
    // The email was verified (on the Verify page), so rating and reviewing are allowed now.
    markVerified() {
      if (this.user) this.user = { ...this.user, emailVerified: true }
    },
    // Ask the backend again who is logged in, for example after verifying in another browser.
    async refresh() {
      try {
        const user = await getCurrentUser()
        this.user = { ...this.user, emailVerified: user.emailVerified }
      } catch {
        // the session ended: nothing to refresh
      }
    },
    // Is there still a valid login cookie? Called once, before the router starts.
    async restore() {
      if (!localStorage.getItem(HINT)) return
      try {
        await this.setUser(await getCurrentUser())
      } catch {
        this.clearLocal()
      }
    },
    // Demo login with no server (kept for testing the pages).
    fakeLogin(role = 'user', username = null) {
      this.role = role
      this.user = { username: username || (role === 'moderator' ? 'mod_demo' : 'demo_user') }
      useLocaleStore().loadForUser(this.user.username)
      usePreferencesStore().loadForUser(this.user.username)
    },
    clearLocal() {
      this.role = 'guest'
      this.user = null
      localStorage.removeItem(HINT)
      useLocaleStore().reset()
      usePreferencesStore().reset()
    },
    logout() {
      this.clearLocal()
      logoutRequest().catch(() => {}) // the page does not wait for the server
    },
  },
})
import { defineStore } from 'pinia'
import { getPreferences, savePreferences } from '@/api/onboarding'
import { useLocaleStore } from '@/stores/locale'

/**
 * What the logged-in user picked in Onboarding: genres, streaming services,
 * region, language, blur spoilers, and whether Onboarding is done.
 *
 * The backend keeps them (GET and PUT /api/preferences), so they follow the user to any device.
 * A copy is also saved in this browser (key = framerate_preferences:<username>), so the app still
 * has something to show if the server cannot be reached.
 * The auth store calls loadForUser() on login and reset() on logout.
 */

const KEY = 'framerate_preferences'

const defaults = () => ({
  genres: [],
  providers: [],
  region: 'Philippines',
  language: 'en', // language code, like 'en', 'fil', 'es', 'ja'
  blurSpoilers: false,
  completed: false, // true after Finish or Skip
})

function read(username) {
  try {
    const raw = localStorage.getItem(`${KEY}:${username}`)
    if (!raw) return {}
    const data = JSON.parse(raw)
    return {
      genres: Array.isArray(data.genres) ? data.genres : [],
      providers: Array.isArray(data.providers) ? data.providers : [],
      region: typeof data.region === 'string' ? data.region : 'Philippines',
      language: typeof data.language === 'string' ? data.language : 'en',
      blurSpoilers: data.blurSpoilers === true,
      completed: data.completed === true,
    }
  } catch {
    return {}
  }
}

function write(username, data) {
  try {
    localStorage.setItem(`${KEY}:${username}`, JSON.stringify(data))
  } catch {
    // ignore blocked storage
  }
}

export const usePreferencesStore = defineStore('preferences', {
  state: () => ({ ...defaults(), owner: null }), // owner = username these choices belong to
  actions: {
    // Called on login: load this user's saved choices from the backend (or from this browser's copy
    // when the server cannot be reached). Returns a promise that finishes when they are loaded.
    async loadForUser(username) {
      Object.assign(this, defaults(), read(username), { owner: username })
      try {
        const saved = await getPreferences()
        if (this.owner !== username) return // someone else logged in meanwhile
        Object.assign(this, saved)
        this.persist()
        // A user who finished onboarding keeps the language they chose on every device.
        if (saved.completed) useLocaleStore().setLanguage(saved.language, username)
      } catch {
        // keep the copy from this browser
      }
    },
    // Called on logout: clear everything so the next user starts clean
    reset() {
      Object.assign(this, defaults(), { owner: null })
    },
    // Send the choices to the backend. Throws when that fails, so the page can say so.
    async save({ genres, providers, region, language, blurSpoilers }) {
      const saved = await savePreferences({ genres, providers, region, language, blurSpoilers })
      Object.assign(this, saved)
      this.persist()
    },
    // "Skip" in Onboarding: finish it without picking anything.
    async skip() {
      await this.save({
        genres: this.genres,
        providers: this.providers,
        region: this.region,
        language: this.language,
        blurSpoilers: this.blurSpoilers,
      })
    },
    // Save this browser's copy
    persist() {
      if (!this.owner) return
      write(this.owner, {
        genres: this.genres,
        providers: this.providers,
        region: this.region,
        language: this.language,
        blurSpoilers: this.blurSpoilers,
        completed: this.completed,
      })
    },
  },
})

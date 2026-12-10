import { http } from './client'
import { countryCodeToName, countryNameToCode } from '@/utils/countriesAndLanguages'

// Suggestions for the onboarding page. The page only reads the streaming service names from this;
// the countries and languages come from utils/countriesAndLanguages.js.
export const getOnboardingOptions = async () => {
  const { data } = await http.get('/onboarding/options')
  return { providers: data.services.map((s) => s.label) }
}

// The backend says {genres, services, region: 'PH', language, blurSpoilers, onboardingCompleted}.
// The app says  {genres, providers, region: 'Philippines', language, blurSpoilers, completed}.
const toApp = (p) => ({
  genres: p.genres,
  providers: p.services,
  region: countryCodeToName(p.region),
  language: p.language,
  blurSpoilers: p.blurSpoilers,
  completed: p.onboardingCompleted,
})

const toBackend = (p) => ({
  genres: p.genres,
  services: p.providers,
  region: countryNameToCode(p.region),
  language: p.language,
  blurSpoilers: p.blurSpoilers,
})

export const getPreferences = async () => toApp((await http.get('/preferences')).data)

// Saving also marks onboarding as done, so "Skip" is a save with the current values.
export const savePreferences = async (prefs) => toApp((await http.put('/preferences', toBackend(prefs))).data)

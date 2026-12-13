<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { getProfileActivity, updateAccount } from '@/api/profile'
import { useAuthStore } from '@/stores/auth'
import { usePreferencesStore } from '@/stores/preferences'
import { useToastStore } from '@/stores/toast'
import BaseAvatar from '@/components/BaseAvatar.vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseDropdown from '@/components/BaseDropdown.vue'
import EditProfileDialog from '@/components/EditProfileDialog.vue'
import BaseTabs from '@/components/BaseTabs.vue'
import BaseToggle from '@/components/BaseToggle.vue'
import PageBanner from '@/components/PageBanner.vue'
import SkeletonLoader from '@/components/SkeletonLoader.vue'


const router = useRouter()
const auth = useAuthStore()
const prefs = usePreferencesStore()
const toast = useToastStore()


const PREVIEW_COUNT = 4 // cards shown before "View all"


// Choices shown in the Preferences panel. Saved values stay in English (see preferences store).
const GENRE_OPTIONS = ['Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Music', 'Mystery', 'Romance', 'Sci-Fi', 'Thriller', 'War', 'Western']
const PROVIDER_OPTIONS = ['Netflix', 'Max', 'Apple TV+', 'Disney+', 'Prime Video', 'Hulu']
const REGION_OPTIONS = ['Philippines', 'United States', 'United Kingdom', 'Canada', 'Australia', 'Singapore', 'Japan', 'Spain']


const state = ref('loading') // loading | ready | error
const activity = ref({ joined: '', favorites: [], ratings: [], reviews: [] })
let requestId = 0


const activeTab = ref('favorites')
const showAll = ref(false)
watch(activeTab, () => { showAll.value = false })


const username = computed(() => auth.user?.username ?? '')

// ---- Edit profile: username and/or password ----
const editOpen = ref(false)
const editErrors = ref({})
const editBusy = ref(false)

function openEdit() {
  editErrors.value = {}
  editOpen.value = true
}

async function saveProfile(changes) {
  editBusy.value = true
  editErrors.value = {}
  try {
    const user = await updateAccount(changes)
    auth.renameUser(user.username)
    editOpen.value = false
    toast.show(changes.newPassword && !changes.username ? 'Password changed' : 'Profile updated')
  } catch (e) {
    if (e?.fields && Object.keys(e.fields).length) editErrors.value = e.fields
    else toast.show(e?.message || 'Could not update your profile', 'error')
  } finally {
    editBusy.value = false
  }
}


const tabs = computed(() => [
  { key: 'favorites', label: 'Favorites', count: activity.value.favorites.length },
  { key: 'ratings', label: 'Rating History', count: activity.value.ratings.length },
  { key: 'reviews', label: 'Reviews', count: activity.value.reviews.length },
])


const activeItems = computed(() => activity.value[activeTab.value])
const visibleItems = computed(() => (showAll.value ? activeItems.value : activeItems.value.slice(0, PREVIEW_COUNT)))
const canExpand = computed(() => activeItems.value.length > PREVIEW_COUNT)


// "March 2023" (parsed as a local date so the month never shifts)
const joinedText = computed(() =>
  activity.value.joined
    ? new Date(`${activity.value.joined}T00:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : '',
)
const formatDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })


// The three genres that show up most in the user's favorite movies.
const favoriteGenres = computed(() => {
  const counts = new Map()
  for (const movie of activity.value.favorites) {
    for (const g of movie.genres ?? []) counts.set(g, (counts.get(g) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g)
})


const genreLine = (movie) => (movie.genres?.length ? movie.genres.slice(0, 2).join('/') : '')


// ---- Preferences: edit a copy, write it to the store only on Save ----
const draft = reactive({ genres: [], providers: [], region: 'Philippines', blurSpoilers: false })
const saving = ref(false)


function syncDraft() {
  draft.genres = [...prefs.genres]
  draft.providers = [...prefs.providers]
  draft.region = prefs.region
  draft.blurSpoilers = prefs.blurSpoilers
}
// Runs now, and again when another user logs in and their choices load.
watch(() => prefs.owner, syncDraft, { immediate: true })


const genreChoices = computed(() => [...new Set([...GENRE_OPTIONS, ...draft.genres])])
const providerChoices = computed(() => [...new Set([...PROVIDER_OPTIONS, ...draft.providers])])
const regionOptions = computed(() =>
  [...new Set([...REGION_OPTIONS, draft.region])].map((r) => ({ value: r, label: r })),
)


function toggleIn(list, value) {
  const i = list.indexOf(value)
  if (i === -1) list.push(value)
  else list.splice(i, 1)
}


async function savePreferences() {
  if (!draft.genres.length) {
    toast.show('Pick at least 1 genre.', 'error')
    return
  }
  saving.value = true
  try {
    await prefs.save({
      genres: [...draft.genres],
      providers: [...draft.providers],
      region: draft.region,
      language: prefs.language, // language is changed elsewhere, keep it as it is
      blurSpoilers: draft.blurSpoilers,
    })
    toast.show('Preferences saved')
  } catch (e) {
    toast.show(e?.message || 'Could not save your preferences', 'error')
  } finally {
    saving.value = false
  }
}


function logOut() {
  auth.logout()
  router.push({ name: 'home' })
}


async function load() {
  const current = ++requestId
  state.value = 'loading'
  try {
    const data = await getProfileActivity()
    if (current !== requestId) return
    activity.value = data
    state.value = 'ready'
  } catch {
    if (current === requestId) state.value = 'error'
  }
}


watch(
  () => auth.isLoggedIn,
  (loggedIn) => {
    if (loggedIn) load()
  },
  { immediate: true },
)
</script>


<template>
  <main class="profile">
    <!-- Guests should not normally get here; show a short message instead of an empty page -->
    <section v-if="!auth.isLoggedIn" class="container profile__guest">
      <h1>Your Profile</h1>
      <p>Log in to see your profile.</p>
      <BaseButton @click="router.push({ name: 'login' })">Log In</BaseButton>
    </section>


    <template v-else>
      <PageBanner>
        <BaseAvatar :name="username" :size="150" />
        <div class="who">
          <h1 class="who__name">{{ username }}</h1>
          <p class="who__meta">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span>Joined {{ joinedText }} · {{ prefs.region }}</span>
          </p>
        </div>
        <BaseButton class="banner__edit" variant="secondary" @click="openEdit">
          Edit profile
        </BaseButton>
      </PageBanner>
      <EditProfileDialog
        :open="editOpen"
        :username="username"
        :errors="editErrors"
        :busy="editBusy"
        @close="editOpen = false"
        @submit="saveProfile"
      />


      <div class="container profile__body">
        <div v-if="state === 'loading'" class="profile__loading" aria-busy="true">
          <SkeletonLoader height="40px" />
          <SkeletonLoader height="260px" />
        </div>


        <div v-else-if="state === 'error'" class="profile__message">
          <p>We couldn’t load your profile. Please try again.</p>
          <BaseButton @click="load">Try again</BaseButton>
        </div>


        <div v-else class="profile__grid">
          <!-- Left: activity tabs -->
          <section class="activity" aria-label="Your activity">
            <BaseTabs v-model="activeTab" :tabs="tabs" />


            <div class="activity__bar">
              <button v-if="canExpand" type="button" class="link" @click="showAll = !showAll">
                {{ showAll ? 'Show less' : `View all ${activeItems.length}` }}
                <span aria-hidden="true">{{ showAll ? '↑' : '→' }}</span>
              </button>
            </div>


            <p v-if="!activeItems.length" class="activity__empty">Nothing here yet.</p>


            <!-- Favorites -->
            <ul v-else-if="activeTab === 'favorites'" class="posters">
              <li v-for="movie in visibleItems" :key="movie.id" class="poster">
                <RouterLink :to="`/movie/${movie.id}`" class="poster__link">
                  <span class="poster__img">
                    <img v-if="movie.poster" :src="movie.poster" :alt="movie.title" />
                    <span v-else class="poster__placeholder">{{ movie.title }}</span>
                    <span class="poster__heart" aria-label="Favorite">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
                      </svg>
                    </span>
                  </span>
                  <span class="poster__title">{{ movie.title }}</span>
                  <span class="poster__meta">{{ movie.year }}<template v-if="genreLine(movie)"> · {{ genreLine(movie) }}</template></span>
                </RouterLink>
              </li>
            </ul>


            <!-- Rating history -->
            <ul v-else-if="activeTab === 'ratings'" class="rows">
              <li v-for="r in visibleItems" :key="r.movie.id" class="row">
                <RouterLink :to="`/movie/${r.movie.id}`" class="row__link">
                  <span class="row__poster">
                    <img v-if="r.movie.poster" :src="r.movie.poster" :alt="r.movie.title" />
                    <span v-else>{{ r.movie.title.charAt(0) }}</span>
                  </span>
                  <span class="row__info">
                    <span class="row__title">{{ r.movie.title }}</span>
                    <span class="row__meta">Rated {{ formatDate(r.date) }}</span>
                  </span>
                </RouterLink>
                <span class="row__score" :aria-label="`${r.score} out of 5`">★ {{ r.score }}/5</span>
              </li>
            </ul>


            <!-- Reviews -->
            <ul v-else class="rows">
              <li v-for="r in visibleItems" :key="r.movie.id" class="row row--review">
                <RouterLink :to="`/movie/${r.movie.id}`" class="row__link">
                  <span class="row__poster">
                    <img v-if="r.movie.poster" :src="r.movie.poster" :alt="r.movie.title" />
                    <span v-else>{{ r.movie.title.charAt(0) }}</span>
                  </span>
                  <span class="row__info">
                    <span class="row__title">{{ r.movie.title }}</span>
                    <span class="row__meta">Reviewed {{ formatDate(r.date) }}</span>
                    <span class="row__text">{{ r.text }}</span>
                  </span>
                </RouterLink>
              </li>
            </ul>


            <div class="genres">
              <span class="genres__label">Favorite Genres</span>
              <ul v-if="favoriteGenres.length" class="genres__list">
                <li v-for="g in favoriteGenres" :key="g" class="tag">{{ g }}</li>
              </ul>
              <span v-else class="muted">Add favorites to see your top genres.</span>
            </div>


            <div class="account">
              <BaseButton variant="danger" @click="logOut">Log out</BaseButton>
              <p class="account__mod">
                Are you a moderator?
                <RouterLink :to="{ name: 'moderation' }" class="link">Click here</RouterLink>
              </p>
            </div>
          </section>


          <!-- Right: preferences -->
          <aside class="prefs card" aria-labelledby="prefs-title">
            <h2 id="prefs-title" class="prefs__title">Preferences</h2>
            <p class="prefs__hint">These settings shape your recommendations.</p>


            <fieldset class="field">
              <legend class="field__label">Genres</legend>
              <div class="chips">
                <button
                  v-for="g in genreChoices"
                  :key="g"
                  type="button"
                  :class="['chip', { 'is-on': draft.genres.includes(g) }]"
                  :aria-pressed="draft.genres.includes(g)"
                  @click="toggleIn(draft.genres, g)"
                >{{ g }}</button>
              </div>
            </fieldset>


            <fieldset class="field">
              <legend class="field__label">Streaming Services</legend>
              <div class="tiles">
                <button
                  v-for="p in providerChoices"
                  :key="p"
                  type="button"
                  :class="['tile', { 'is-on': draft.providers.includes(p) }]"
                  :aria-pressed="draft.providers.includes(p)"
                  @click="toggleIn(draft.providers, p)"
                >{{ p }}</button>
              </div>
            </fieldset>


            <BaseDropdown v-model="draft.region" label="Region" :options="regionOptions" />


            <div class="spoiler">
              <div class="spoiler__text">
                <span class="field__label">Spoiler blur</span>
                <span class="spoiler__hint">Keep plot twists a surprise. Blur spoilers in reviews.</span>
              </div>
              <BaseToggle v-model="draft.blurSpoilers" aria-label="Spoiler blur" />
            </div>


            <BaseButton class="prefs__save" :disabled="saving" @click="savePreferences">Save preferences</BaseButton>
          </aside>
        </div>
      </div>
    </template>
  </main>
</template>


<style scoped>
.muted { color: var(--color-text-muted); font-size: var(--text-sm); }
.link { color: var(--color-text-muted); font-size: var(--text-sm); text-decoration: none; background: none; padding: 0; }
.link:hover { color: var(--color-primary); }


.profile__guest { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); padding-top: var(--space-8); padding-bottom: var(--space-8); }
.profile__guest h1 { font-family: var(--font-heading); font-size: var(--text-xl); }
.profile__guest p { color: var(--color-text-muted); }


/* Banner content */
.who { display: flex; flex-direction: column; gap: var(--space-2); min-width: 0; flex: 1; }
.who__name { font-family: var(--font-body); font-size: var(--text-2xl); font-weight: 700; line-height: 1.15; overflow-wrap: anywhere; }
.who__meta { display: flex; align-items: center; gap: var(--space-2); color: var(--color-text-muted); font-size: var(--text-sm); }
.banner__edit { align-self: flex-start; margin-top: var(--space-2); }


.profile__body { padding-top: var(--space-6); padding-bottom: var(--space-8); }
.profile__loading { display: flex; flex-direction: column; gap: var(--space-3); }
.profile__message { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); color: var(--color-text-muted); }
.profile__grid { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: var(--space-8); align-items: start; }


.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
}


/* Activity */
.activity { min-width: 0; }
.activity__bar { display: flex; justify-content: flex-end; min-height: 28px; padding-top: var(--space-2); }
.activity__empty { padding: var(--space-8) 0; text-align: center; color: var(--color-text-muted); }


.posters { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: var(--space-4); padding: 0; margin: var(--space-2) 0 0; }
.poster__link { display: flex; flex-direction: column; gap: 2px; color: inherit; text-decoration: none; }
.poster__img {
  position: relative; display: flex; align-items: center; justify-content: center;
  aspect-ratio: 2 / 3; border-radius: var(--radius-md); overflow: hidden;
  background: var(--color-surface); border: 1px solid var(--color-border);
  transition: transform 0.15s, box-shadow 0.15s;
}
.poster__link:hover .poster__img { transform: translateY(-3px); box-shadow: var(--shadow-card); }
.poster__img img { width: 100%; height: 100%; object-fit: cover; }
.poster__placeholder { padding: var(--space-3); text-align: center; color: var(--color-text-muted); font-size: var(--text-sm); }
.poster__heart {
  position: absolute; top: var(--space-2); right: var(--space-2);
  width: 26px; height: 26px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: rgba(0, 0, 0, 0.55); color: var(--color-text);
}
.poster__title { margin-top: var(--space-2); font-size: var(--text-sm); font-weight: 600; }
.poster__meta { color: var(--color-text-muted); font-size: 0.75rem; }


.rows { list-style: none; padding: 0; margin: var(--space-2) 0 0; display: flex; flex-direction: column; }
.row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); padding: var(--space-3) 0; }
.row + .row { border-top: 1px solid var(--color-border); }
.row__link { display: flex; align-items: flex-start; gap: var(--space-3); color: inherit; text-decoration: none; min-width: 0; }
.row__link:hover .row__title { color: var(--color-primary); }
.row__poster {
  flex-shrink: 0; width: 44px; aspect-ratio: 2 / 3;
  border-radius: var(--radius-sm); overflow: hidden;
  background: var(--color-bg); border: 1px solid var(--color-border);
  display: flex; align-items: center; justify-content: center;
  color: var(--color-text-muted); font-weight: 600;
}
.row__poster img { width: 100%; height: 100%; object-fit: cover; }
.row__info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.row__title { font-weight: 600; font-size: var(--text-sm); transition: color 0.15s; }
.row__meta { color: var(--color-text-muted); font-size: 0.75rem; }
.row__text { margin-top: var(--space-1); font-size: var(--text-sm); }
.row__score { flex-shrink: 0; font-weight: 600; font-size: var(--text-sm); color: var(--color-primary); }


.genres { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-4); margin-top: var(--space-6); padding: var(--space-4) 0; border-top: 1px solid var(--color-border); border-bottom: 1px solid var(--color-border); }
.genres__label { font-weight: 600; font-size: var(--text-sm); }
.genres__list { list-style: none; display: flex; flex-wrap: wrap; gap: var(--space-2); padding: 0; margin: 0; }
.tag { padding: 4px var(--space-3); border-radius: 999px; background: var(--color-surface-hover); border: 1px solid var(--color-border); font-size: var(--text-sm); font-weight: 600; }


.account { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); margin-top: var(--space-4); }
.account__mod { color: var(--color-text-muted); font-size: var(--text-sm); text-align: right; }


/* Preferences */
.prefs { display: flex; flex-direction: column; gap: var(--space-5, 20px); padding: var(--space-5, 20px); }
.prefs__title { font-family: var(--font-heading); font-size: var(--text-xl); }
.prefs__hint { margin-top: calc(var(--space-2) * -1); color: var(--color-text-muted); font-size: var(--text-sm); }
.field { border: 0; padding: 0; margin: 0; display: flex; flex-direction: column; gap: var(--space-2); min-width: 0; }
.field__label { font-size: var(--text-sm); font-weight: 600; padding: 0; }
.chips, .tiles { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.chip {
  padding: 4px var(--space-3); border-radius: 999px;
  background: var(--color-surface-hover); border: 1px solid var(--color-border);
  color: var(--color-text-muted); font-size: var(--text-sm); font-weight: 600;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.chip:hover { color: var(--color-text); }
.chip.is-on { color: var(--color-text); border-color: var(--color-primary); background: var(--color-surface); }
.tile {
  padding: var(--space-3) var(--space-4); border-radius: var(--radius-md);
  background: var(--color-bg); border: 1px solid var(--color-border);
  color: var(--color-text-muted); font-weight: 700;
  transition: border-color 0.15s, color 0.15s;
}
.tile:hover { color: var(--color-text); }
.tile.is-on { color: var(--color-text); border-color: var(--color-primary); }
.chip:focus-visible, .tile:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }


.spoiler { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); }
.spoiler__text { display: flex; flex-direction: column; gap: 2px; }
.spoiler__hint { color: var(--color-text-muted); font-size: 0.75rem; }
.prefs__save { align-self: center; }


@media (max-width: 900px) {
  .profile__grid { grid-template-columns: minmax(0, 1fr); }
  .prefs { order: -1; }
}
@media (max-width: 700px) {
  .who__name { font-size: var(--text-xl); }
  .account { flex-direction: column; align-items: flex-start; }
  .account__mod { text-align: left; }
}
</style>

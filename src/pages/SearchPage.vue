<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import { addToWatchlistIfMissing } from '@/api/watchlist'
import { discoverByGenre, getPopular, getTopRatedPage, searchMovies } from '@/api/movies'
import MovieCard from '@/components/MovieCard.vue'
import SkeletonLoader from '@/components/SkeletonLoader.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const toast = useToastStore()

const query = ref(String(route.query.q || ''))
const popular = ref([])
const results = ref([])
const loading = ref(true)

// Browsing a genre: the Home page sends people here as /search?genre=Crime
const genre = computed(() => String(route.query.genre || '').trim())
const genreMovies = ref([])
const genrePage = ref(1)
const genreTotalPages = ref(1)
const genreLoading = ref(false)
const genreError = ref(false)

// Top Rated on FrameRate, from the Home page's "See all": /search?list=top-rated
const topList = computed(() => route.query.list === 'top-rated')
const topMovies = ref([])
const topPage = ref(1)
const topHasMore = ref(false)
const topFallback = ref(false)
const topLoading = ref(false)
const topError = ref(false)

let debounceTimer = null
let requestId = 0
let genreRequestId = 0
let topRequestId = 0

// Loads the first page of the ranking, or the next one when more is true.
async function loadTop(more = false) {
  const id = ++topRequestId
  const page = more ? topPage.value + 1 : 1
  topLoading.value = true
  topError.value = false
  if (!more) topMovies.value = []
  try {
    const data = await getTopRatedPage(page)
    if (id !== topRequestId) return
    topMovies.value = more ? [...topMovies.value, ...data.movies] : data.movies
    topPage.value = page
    topHasMore.value = data.hasMore
    if (!more) topFallback.value = data.fallback
  } catch {
    if (id === topRequestId) topError.value = true
  } finally {
    if (id === topRequestId) topLoading.value = false
  }
}

// Loads the first page of the genre, or the next one when more is true.
async function loadGenre(more = false) {
  if (!genre.value) return
  const id = ++genreRequestId
  const page = more ? genrePage.value + 1 : 1
  genreLoading.value = true
  genreError.value = false
  if (!more) genreMovies.value = []
  try {
    const data = await discoverByGenre(genre.value, page)
    if (id !== genreRequestId) return // another genre was picked meanwhile
    genreMovies.value = more ? [...genreMovies.value, ...data.movies] : data.movies
    genrePage.value = data.page
    genreTotalPages.value = data.totalPages
  } catch {
    if (id === genreRequestId) genreError.value = true
  } finally {
    if (id === genreRequestId) genreLoading.value = false
  }
}

// Opening or leaving the Top Rated list.
watch(topList, async (value) => {
  if (value) return loadTop()
  if (!genre.value && !popular.value.length) popular.value = await getPopular()
})

// A different genre in the URL (or none) loads that genre.
watch(genre, async (value) => {
  if (value) return loadGenre()
  if (!popular.value.length) popular.value = await getPopular() // the genre was cleared: show the popular list again
})

async function runSearch() {
  const q = query.value.trim()
  const id = ++requestId
  loading.value = true
  const data = q ? await searchMovies(q) : []
  if (id !== requestId) return // a newer search already started
  results.value = data
  loading.value = false
}

// Typing: wait a moment, update the URL, then search
watch(query, (value) => {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    const q = value.trim()
    router.replace({ name: 'search', query: q ? { q } : {} })
    runSearch()
  }, 250)
})

// The navbar search bar changes the URL, so keep the page in sync
watch(
  () => route.query.q,
  (value) => {
    const next = String(value || '')
    if (next !== query.value) query.value = next
  },
)

function clearQuery() {
  query.value = ''
}

async function addToWatchlist(movie) {
  if (!auth.isLoggedIn) {
    router.push({ name: 'login' })
    return
  }
  try {
    const added = await addToWatchlistIfMissing(movie.id)
    toast.show(added ? `Added “${movie.title}” to your watchlist` : `“${movie.title}” is already in your watchlist`)
  } catch (e) {
    toast.show(e?.message || 'Could not update your watchlist', 'error')
  }
}

onMounted(async () => {
  if (topList.value && !query.value.trim()) {
    loading.value = false
    loadTop()
    return
  }
  if (genre.value && !query.value.trim()) {
    loading.value = false
    loadGenre()
    return
  }
  popular.value = await getPopular()
  if (query.value.trim()) await runSearch()
  else loading.value = false
})
onBeforeUnmount(() => clearTimeout(debounceTimer))
</script>

<template>
  <main class="container search-page">
    <form class="bar" role="search" @submit.prevent="runSearch">
      <svg class="bar__icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <line x1="16.5" y1="16.5" x2="21" y2="21" />
      </svg>
      <input
        v-model="query"
        type="text"
        class="bar__input"
        placeholder="Search for movies & more"
        aria-label="Search for movies"
        autofocus
      />
      <button v-if="query" type="button" class="bar__clear" aria-label="Clear search" @click="clearQuery">×</button>
    </form>

    <!-- Results -->
    <section v-if="query.trim()" class="block">
      <h2 class="block__title">
        Results for “{{ query.trim() }}”
        <span v-if="!loading" class="block__count">({{ results.length }})</span>
      </h2>
      <div v-if="loading" class="grid">
        <SkeletonLoader v-for="n in 5" :key="n" width="180px" height="320px" />
      </div>
      <div v-else-if="results.length" class="grid">
        <MovieCard v-for="m in results" :key="m.id" :movie="m" @add="addToWatchlist" />
      </div>
      <p v-else class="empty">No movies found. Try a different title.</p>
    </section>

    <!-- FrameRate's own ranking, from "See all" on the Home page -->
    <section v-else-if="topList" class="block">
      <h2 class="block__title">
        Top Rated on FrameRate
        <button type="button" class="block__clear" @click="router.push({ name: 'search' })">Clear</button>
      </h2>
      <p v-if="topFallback" class="note">Nobody has rated a movie yet, so these are TMDB’s best rated. Rate some to build FrameRate’s own ranking.</p>
      <div v-if="topLoading && !topMovies.length" class="grid">
        <SkeletonLoader v-for="n in 5" :key="n" width="180px" height="320px" />
      </div>
      <p v-else-if="topError" class="empty">
        We couldn’t load the ranking.
        <button type="button" class="block__clear" @click="loadTop()">Try again</button>
      </p>
      <p v-else-if="!topMovies.length" class="empty">No rated movies yet.</p>
      <template v-else>
        <div class="grid">
          <MovieCard v-for="m in topMovies" :key="m.id" :movie="m" @add="addToWatchlist" />
        </div>
        <div v-if="topHasMore" class="more">
          <button type="button" class="more__btn" :disabled="topLoading" @click="loadTop(true)">
            {{ topLoading ? 'Loading…' : 'Show more' }}
          </button>
        </div>
      </template>
    </section>

    <!-- One genre, from Browse by Genre on the Home page -->
    <section v-else-if="genre" class="block">
      <h2 class="block__title">
        {{ genre }} movies
        <button type="button" class="block__clear" @click="router.push({ name: 'search' })">Clear</button>
      </h2>
      <div v-if="genreLoading && !genreMovies.length" class="grid">
        <SkeletonLoader v-for="n in 5" :key="n" width="180px" height="320px" />
      </div>
      <p v-else-if="genreError" class="empty">
        We couldn’t load {{ genre }} movies.
        <button type="button" class="block__clear" @click="loadGenre()">Try again</button>
      </p>
      <p v-else-if="!genreMovies.length" class="empty">No {{ genre }} movies found.</p>
      <template v-else>
        <div class="grid">
          <MovieCard v-for="m in genreMovies" :key="m.id" :movie="m" @add="addToWatchlist" />
        </div>
        <div v-if="genrePage < genreTotalPages" class="more">
          <button type="button" class="more__btn" :disabled="genreLoading" @click="loadGenre(true)">
            {{ genreLoading ? 'Loading…' : 'Show more' }}
          </button>
        </div>
      </template>
    </section>

    <!-- Popular searches -->
    <section v-else class="block">
      <h2 class="block__title">Popular Searches</h2>
      <div v-if="loading" class="grid">
        <SkeletonLoader v-for="n in 5" :key="n" width="180px" height="320px" />
      </div>
      <div v-else class="grid">
        <MovieCard v-for="m in popular" :key="m.id" :movie="m" @add="addToWatchlist" />
      </div>
    </section>
  </main>
</template>

<style scoped>
.search-page { padding-top: var(--space-8); padding-bottom: var(--space-8); }

.bar {
  position: relative;
  display: flex;
  align-items: center;
  max-width: 640px;
  margin: 0 auto var(--space-8);
}
.bar__icon { position: absolute; left: var(--space-4); color: var(--color-text-muted); pointer-events: none; }
.bar__input {
  width: 100%;
  padding: 14px 48px 14px 52px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  color: var(--color-text);
  font-size: var(--text-md);
  transition: border-color 0.15s;
}
.bar__input::placeholder { color: var(--color-text-muted); }
.bar__input:hover { border-color: var(--color-text-muted); }
.bar__input:focus-visible { border-color: var(--color-nav-active); outline: none; box-shadow: 0 0 0 2px var(--color-nav-active); }
.bar__clear {
  position: absolute;
  right: var(--space-4);
  width: 28px;
  height: 28px;
  border-radius: 50%;
  color: var(--color-text-muted);
  font-size: 22px;
  line-height: 1;
}
.bar__clear:hover { color: var(--color-text); background: var(--color-surface-hover); }

.block__title { font-family: var(--font-body); font-size: var(--text-lg); font-weight: 600; margin-bottom: var(--space-4); }
.block__count { color: var(--color-text-muted); font-weight: 400; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, 180px); gap: var(--space-6) var(--space-4); }
.note { color: var(--color-text-muted); font-size: var(--text-sm); margin-bottom: var(--space-4); }
.empty { color: var(--color-text-muted); padding: var(--space-8) 0; text-align: center; }
.block__clear { background: none; color: var(--color-primary); font-size: var(--text-sm); font-weight: 600; margin-left: var(--space-3); }
.block__clear:hover { text-decoration: underline; }
.more { display: flex; justify-content: center; margin-top: var(--space-6); }
.more__btn {
  padding: var(--space-2) var(--space-6); border: 1px solid var(--color-border); border-radius: var(--radius-md);
  background: var(--color-surface); color: var(--color-text); font-weight: 600;
}
.more__btn:hover:not(:disabled) { background: var(--color-surface-hover); }
</style>
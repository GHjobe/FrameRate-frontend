<script setup>
import { computed, nextTick, ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { usePreferencesStore } from '@/stores/preferences'
import { useToastStore } from '@/stores/toast'
import { addToWatchlistIfMissing } from '@/api/watchlist'
import { getFeatured, getGenres, getTopRated, getPopular, getRecommended } from '@/api/movies'
import BaseButton from '@/components/BaseButton.vue'
import BaseChip from '@/components/BaseChip.vue'
import MovieRow from '@/components/MovieRow.vue'

const router = useRouter()
const auth = useAuthStore()
const prefs = usePreferencesStore()
const toast = useToastStore()

const loading = ref(true)
const featured = ref([])
const genres = ref([])

// The user's favourite genres (Onboarding or Profile) come first and carry a star; the rest keep their order.
const orderedGenres = computed(() => {
  const mine = auth.isLoggedIn ? prefs.genres.map((g) => g.toLowerCase()) : []
  const list = genres.value.map((name) => ({ name, mine: mine.includes(name.toLowerCase()) }))
  return [...list.filter((g) => g.mine), ...list.filter((g) => !g.mine)]
})
const topRated = ref([])
const popular = ref([])
const recommended = ref([])

const current = ref(0)
let timer = null

function go(i) {
  current.value = i
  restart()
}
function restart() {
  clearInterval(timer)
  timer = setInterval(() => {
    if (featured.value.length) current.value = (current.value + 1) % featured.value.length
  }, 6000)
}

// The genre row scrolls sideways. Each arrow is greyed out when there is nothing more in that direction.
const genreScroller = ref(null)
const canScrollLeft = ref(false)
const canScrollRight = ref(false)
const scrollGenres = (direction) => genreScroller.value?.scrollBy({ left: direction * 300, behavior: 'smooth' })
function updateGenreArrows() {
  const el = genreScroller.value
  if (!el) return
  canScrollLeft.value = el.scrollLeft > 2
  canScrollRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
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
  window.addEventListener('resize', updateGenreArrows)
  const [f, g, t, p, r] = await Promise.all([
    getFeatured(), getGenres(), getTopRated(), getPopular(), getRecommended(auth.isLoggedIn),
  ])
  featured.value = f
  genres.value = g
  topRated.value = t
  popular.value = p
  recommended.value = r
  loading.value = false
  nextTick(updateGenreArrows) // the genre chips are on screen now: show the right arrows
  restart()
})
onBeforeUnmount(() => {
  clearInterval(timer)
  window.removeEventListener('resize', updateGenreArrows)
})
</script>

<template>
  <main>
    <!-- Hero -->
    <section v-if="featured.length" class="hero">
      <div
        v-for="(m, i) in featured"
        :key="m.id"
        :class="['hero__slide', { 'is-active': i === current }]"
        :style="m.backdrop ? { backgroundImage: `url(${m.backdrop})` } : null"
      >
        <div class="hero__shade" />
        <div class="container hero__content">
          <span class="hero__label">Featured</span>
          <h1 class="hero__title">{{ m.title }}</h1>
          <p class="hero__meta">
            {{ m.year }}<template v-if="m.runtime"> &nbsp;|&nbsp; {{ Math.floor(m.runtime / 60) }}h {{ m.runtime % 60 }}m</template>
          </p>
          <div class="hero__actions">
            <BaseButton variant="secondary" @click="router.push(`/movie/${m.id}`)">Expand</BaseButton>
            <BaseButton variant="text" @click="addToWatchlist(m)">+ Add to Watchlist</BaseButton>
          </div>
        </div>
      </div>
      <div class="hero__dots">
        <button
          v-for="(m, i) in featured"
          :key="m.id"
          type="button"
          :class="['hero__dot', { 'is-active': i === current }]"
          :aria-label="`Show ${m.title}`"
          @click="go(i)"
        />
      </div>
    </section>

    <div class="container">
      <!-- Browse by Genre -->
      <section class="genres">
        <h2 class="genres__title">Browse by Genre</h2>
        <div class="genres__wrap">
          <button type="button" class="genres__arrow" aria-label="Scroll genres left" :disabled="!canScrollLeft" @click="scrollGenres(-1)">‹</button>
          <div ref="genreScroller" class="genres__list" @scroll="updateGenreArrows">
            <BaseChip
              v-for="g in orderedGenres"
              :key="g.name"
              :class="{ 'genres__mine': g.mine }"
              :title="g.mine ? 'One of your favourite genres' : undefined"
              @click="router.push({ name: 'search', query: { genre: g.name } })"
            >
              <span v-if="g.mine" aria-hidden="true">★ </span>{{ g.name }}<span v-if="g.mine" class="sr-only"> (favourite)</span>
            </BaseChip>
          </div>
          <button type="button" class="genres__arrow" aria-label="Scroll genres right" :disabled="!canScrollRight" @click="scrollGenres(1)">›</button>
        </div>
      </section>

      <MovieRow
        title="Top Rated on FrameRate"
        :movies="topRated"
        :loading="loading"
        :see-all-to="{ name: 'search', query: { list: 'top-rated' } }"
        @add="addToWatchlist"
      />
      <MovieRow title="Popular Now" :movies="popular" :loading="loading" see-all-to="/search" @add="addToWatchlist" />
      <MovieRow
        v-if="auth.isLoggedIn"
        title="Recommended for You"
        :movies="recommended"
        :loading="loading"
        see-all-to="/for-you"
        @add="addToWatchlist"
      />
    </div>
  </main>
</template>

<style scoped>
.genres__mine { border-color: var(--color-nav-active); color: var(--color-nav-active); font-weight: 600; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.hero { position: relative; height: 460px; overflow: hidden; background: var(--color-surface); }
.hero__slide {
  position: absolute; inset: 0;
  display: flex; align-items: flex-end;
  background: linear-gradient(135deg, #1b2740 0%, #0b1220 70%) center / cover no-repeat;
  opacity: 0; transition: opacity 0.6s;
}
.hero__slide.is-active { opacity: 1; }
.hero__shade {
  position: absolute; inset: 0;
  background: linear-gradient(to top, var(--color-bg) 0%, rgba(11, 18, 32, 0.4) 55%, transparent 100%);
}
.hero__content { position: relative; padding-bottom: var(--space-8); }
.hero__label { color: var(--color-text-muted); font-size: var(--text-sm); }
.hero__title { font-family: var(--font-body); font-weight: 700; font-size: 3.5rem; margin: var(--space-1) 0; }
.hero__meta { color: var(--color-text-muted); margin-bottom: var(--space-4); }
.hero__actions { display: flex; gap: var(--space-3); }
.hero__dots { position: absolute; right: var(--space-8); bottom: var(--space-6); display: flex; gap: var(--space-2); }
.hero__dot { width: 8px; height: 8px; border-radius: 50%; background: var(--color-border); }
.hero__dot:hover { background: var(--color-text-muted); }
.hero__dot.is-active { background: var(--color-text); }

.genres { margin-top: var(--space-8); }
.genres__title { font-family: var(--font-body); font-size: var(--text-lg); font-weight: 600; margin-bottom: var(--space-4); }
.genres__wrap { display: flex; align-items: center; gap: var(--space-3); }
.genres__list { display: flex; gap: var(--space-3); overflow-x: auto; scrollbar-width: none; flex: 1; }
.genres__list::-webkit-scrollbar { display: none; }
.genres__arrow {
  width: 32px; height: 32px; border-radius: 50%;
  border: 1px solid var(--color-border); background: var(--color-surface);
  font-size: 20px; line-height: 1;
}
.genres__arrow:hover:not(:disabled) { background: var(--color-surface-hover); }
.genres__arrow:disabled { opacity: 0.35; cursor: default; }
</style>
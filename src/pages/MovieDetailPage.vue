<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getMovie, getSimilarMovies } from '@/api/movies'
import { addFavorite, getFavoriteIds, removeFavorite } from '@/api/profile'
import { submitReport } from '@/api/reports'
import { getReviews, saveRating, removeRating, addReview, updateReview, toggleHelpful, deleteReview } from '@/api/reviews'
import {
  getWatchlist,
  addToWatchlist,
  updateWatchlistStatus,
  removeFromWatchlist,
  WATCHLIST_STATUSES,
} from '@/api/watchlist'
import { useAuthStore } from '@/stores/auth'
import { usePreferencesStore } from '@/stores/preferences'
import { countryNameToCode } from '@/utils/countriesAndLanguages'
import { useToastStore } from '@/stores/toast'
import BaseButton from '@/components/BaseButton.vue'
import BaseDropdown from '@/components/BaseDropdown.vue'
import BaseTabs from '@/components/BaseTabs.vue'
import BaseTag from '@/components/BaseTag.vue'
import MovieCard from '@/components/MovieCard.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import RateReviewPanel from '@/components/RateReviewPanel.vue'
import ReviewEditDialog from '@/components/ReviewEditDialog.vue'
import ReportPanel from '@/components/ReportPanel.vue'
import ReviewCard from '@/components/ReviewCard.vue'
import ScoreBadge from '@/components/ScoreBadge.vue'
import SkeletonLoader from '@/components/SkeletonLoader.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const prefs = usePreferencesStore()
const toast = useToastStore()

const state = ref('loading') // loading | ready | notfound | error
const movie = ref(null)
const similar = ref([])
const PAGE_SIZE = 5
const reviews = ref([])
const visibleCount = ref(PAGE_SIZE)
const saving = ref(false)
const reporting = ref(false)
const reportOverride = ref(null) // the review being reported; null = the report form is closed
const reportKey = ref(0) // bumped after a report is sent so the form starts fresh
const quickAccessEl = ref(null)
const watchlist = ref([])
const favoriteIds = ref([])
const activeTab = ref('overview')
let requestId = 0

// ---------- data loading ----------
const refreshWatchlist = async () => {
  const list = auth.isLoggedIn ? await getWatchlist() : []
  watchlist.value = (list ?? []).map((item) => ({ ...item }))
}

// "Where to Watch" is for the region the user picked (Philippines until they pick one).
const regionCode = () => (auth.isLoggedIn ? countryNameToCode(prefs.region) : 'PH')

const refreshFavorites = async () => {
  favoriteIds.value = auth.isLoggedIn ? await getFavoriteIds().catch(() => []) : []
}

async function load(id) {
  const current = ++requestId
  state.value = 'loading'
  activeTab.value = 'overview'
  reportOverride.value = null
  try {
    const [m, sim, , revs] = await Promise.all([getMovie(id, regionCode()), getSimilarMovies(id), refreshWatchlist(), getReviews(id), refreshFavorites()])
    if (current !== requestId) return // a newer navigation took over
    movie.value = m ?? null
    similar.value = sim ?? []
    reviews.value = revs ?? []
    visibleCount.value = PAGE_SIZE
    state.value = m ? 'ready' : 'notfound'
  } catch {
    if (current !== requestId) return
    state.value = 'error'
  }
}

watch(
  () => [route.params.id, auth.isLoggedIn, prefs.region],
  ([id]) => load(id),
  { immediate: true },
)

// ---------- display helpers ----------
const runtimeLabel = computed(() => {
  const mins = movie.value?.runtime
  if (!mins) return ''
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h ? `${h}h ${m}m` : `${m}m`
})

const hasScore = computed(() => typeof movie.value?.score === 'number')
const hasRatings = computed(() => typeof movie.value?.ratings === 'number')

const backdropStyle = computed(() =>
  movie.value?.backdrop ? { backgroundImage: `url("${movie.value.backdrop}")` } : {},
)

const distribution = computed(() => {
  const d = movie.value?.distribution
  const counts = [5, 4, 3, 2, 1].map((star) => ({ star, count: Number(d?.[star]) || 0 }))
  const total = counts.reduce((sum, row) => sum + row.count, 0)
  return {
    hasData: total > 0,
    rows: counts.map((row) => ({ ...row, pct: total ? Math.round((row.count / total) * 100) : 0 })),
  }
})

const providerGroups = [
  { key: 'stream', label: 'Stream' },
  { key: 'rent', label: 'Rent' },
  { key: 'buy', label: 'Buy' },
  { key: 'other', label: 'Others' },
]
// Compare service names loosely: "Disney+" (what the user picked) vs "Disney Plus" (what TMDB calls it),
// "Prime Video" vs "Amazon Prime Video". Lower-case, "+" becomes "plus", everything else that is not a
// letter or digit is dropped; then equal, or one contains the other (only when 4+ characters long).
const normalizeService = (name) =>
  String(name ?? '').toLowerCase().replace(/\+/g, 'plus').replace(/[^a-z0-9]/g, '')
const sameService = (a, b) => {
  const x = normalizeService(a)
  const y = normalizeService(b)
  if (!x || !y) return false
  if (x === y) return true
  const [short, long] = x.length <= y.length ? [x, y] : [y, x]
  return short.length >= 4 && long.includes(short)
}
const ownsService = (name) => auth.isLoggedIn && prefs.providers.some((mine) => sameService(mine, name))

const visibleProviderGroups = computed(() =>
  providerGroups
    .map((g) => ({
      ...g,
      items: (movie.value?.providers?.[g.key] ?? []).map((name) => ({ name, mine: ownsService(name) })),
    }))
    .filter((g) => g.items.length),
)
// True when at least one service on this page is one the user picked in Onboarding (drives the legend).
const hasMyService = computed(() => visibleProviderGroups.value.some((g) => g.items.some((i) => i.mine)))

const tabs = computed(() => [
  { key: 'overview', label: 'Overview' },
  { key: 'reviews', label: 'Reviews', count: textReviews.value.length },
  { key: 'similar', label: 'Similar Movies', count: similar.value.length },
])

// ---------- actions ----------
const requireLogin = (action) => {
  if (auth.isLoggedIn) return true
  toast.show(`Log in to ${action}`, 'error')
  return false
}

const onRateReview = () => {
  if (!requireLogin('rate and review movies')) return
  scrollToPanel()
}

// ---------- reviews ----------
// `reviews` holds everything people said. Reviews with text have an id; someone who only rated has id null.
const isOwn = (r) => auth.isLoggedIn && r.username === auth.user?.username
const textReviews = computed(() => reviews.value.filter((r) => r.id !== null))
// The signed-in user's own review is pinned to the top.
const orderedReviews = computed(() => [...textReviews.value.filter(isOwn), ...textReviews.value.filter((r) => !isOwn(r))])
const visibleReviews = computed(() => orderedReviews.value.slice(0, visibleCount.value))
const isHelped = (r) => auth.isLoggedIn && r.myVote === true

// Re-read the reviews and the movie, because a new rating changes the score and the star breakdown.
async function refreshReviewsAndScore() {
  const id = movie.value.id
  const [revs, fresh] = await Promise.all([getReviews(id), getMovie(id, regionCode())])
  reviews.value = revs
  if (fresh) movie.value = { ...movie.value, score: fresh.score, ratings: fresh.ratings, distribution: fresh.distribution }
}

async function handleHelpful(review) {
  if (!requireLogin('mark reviews as helpful')) return
  if (review.username === auth.user?.username) {
    toast.show('You can’t mark your own review as helpful', 'error')
    return
  }
  try {
    const updated = await toggleHelpful(review)
    reviews.value = reviews.value.map((r) => (r.id === updated.id ? updated : r))
  } catch (e) {
    toast.show(e?.message || 'Could not update your vote', 'error')
  }
}

const scrollToPanel = () => quickAccessEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })

// The user's own rating or review (if any).
const ownEntry = computed(() => reviews.value.find(isOwn) ?? null)
// Their written review. Once they have one, Quick Access goes away: Edit and Delete are on the review itself.
const ownReview = computed(() => (ownEntry.value?.id ? ownEntry.value : null))

// Edit opens a popup; Delete asks first.
const editOpen = ref(false)
const deleteOpen = ref(false)
const deleting = ref(false)
const onEditReview = () => { editOpen.value = true }
const onDeleteReview = () => { deleteOpen.value = true }
const movieSubtitle = computed(() => [movie.value?.year, runtimeLabel.value].filter(Boolean).join(' · '))

// Resolves to true when everything was saved (the edit popup closes only then).
async function handleSubmitReview(form) {
  if (!requireLogin('rate and review movies')) return false
  saving.value = true
  const own = ownEntry.value
  // A brand-new rating, or review text written for the first time: the moment to offer "Watched".
  // Editing an existing review does not ask again.
  const isNew = !own || Boolean(form.text && !own.id)
  try {
    await saveRating(movie.value.id, form.rating)
    if (form.text) {
      if (own?.id) await updateReview(own.id, { text: form.text, spoiler: form.spoiler })
      else await addReview({ movieId: movie.value.id, text: form.text, spoiler: form.spoiler })
    } else if (own?.id) {
      await deleteReview(own.id) // the text was cleared: keep the stars, drop the review
    }
    await refreshReviewsAndScore()
    const message = form.text ? (own?.id ? 'Your review was updated' : 'Your review was posted') : 'Your rating was saved'
    if (!(isNew && (await offerWatched(message)))) toast.show(message)
    activeTab.value = 'reviews'
    return true
  } catch (e) {
    toast.show(e?.message || 'Could not save your review', 'error')
    await refreshReviewsAndScore().catch(() => {}) // the stars may have been saved even if the text was not
    return false
  } finally {
    saving.value = false
  }
}

// After a new rating or review, keep the watchlist in step. Shows its own toast and returns true,
// or returns false when nothing is needed (the caller then shows the ordinary toast):
//  - not on the watchlist: add it as Watched and say so
//  - Plan to Watch or On Hold: ask "Move to Watched?" with Confirm / No
//  - already Watched, or Dropped (a deliberate choice, so it is left alone): nothing
// A failure here never affects the rating or review, which were saved already.
async function offerWatched(message) {
  const id = movie.value.id
  try {
    await refreshWatchlist()
    const item = watchlistItem.value
    if (!item) {
      await addToWatchlist(id, 'watched')
      await refreshWatchlist()
      toast.show(`${message}. Movie automatically set to Watched.`)
      return true
    }
    if (item.status === 'plan' || item.status === 'hold') {
      toast.show(`${message}! Move movie to Watched?`, 'success', 10000, [
        {
          label: 'Confirm',
          onClick: async () => {
            try {
              await updateWatchlistStatus(id, 'watched')
              await refreshWatchlist()
              toast.show('Moved to Watched')
            } catch {
              toast.show('Could not update your watchlist', 'error')
            }
          },
        },
        { label: 'No' },
      ])
      return true
    }
  } catch {
    // the watchlist could not be read or changed: just show the normal message
  }
  return false
}

async function submitEdit(form) {
  if (await handleSubmitReview(form)) editOpen.value = false
}

// Removes the rating together with any review text.
async function handleRemoveRating() {
  const hadReview = Boolean(ownReview.value)
  try {
    await removeRating(movie.value.id)
    await refreshReviewsAndScore()
    toast.show(hadReview ? 'Your review was deleted' : 'Your rating was deleted')
    return true
  } catch (e) {
    toast.show(e?.message || 'Could not delete your review', 'error')
    return false
  }
}

async function confirmDeleteReview() {
  deleting.value = true
  const done = await handleRemoveRating()
  deleting.value = false
  if (done) deleteOpen.value = false
}

// Reports are for reviews only: pick one with its Report button.
const reportTarget = computed(() => reportOverride.value)

const onReportReview = (review) => {
  if (!requireLogin('report a review')) return
  reportOverride.value = { type: 'review', id: review.id, label: `review by ${review.username}` }
  nextTick(scrollToPanel)
}

async function handleSubmitReport({ reason, details }) {
  if (!requireLogin('report content')) return
  reporting.value = true
  try {
    await submitReport({ reviewId: reportTarget.value.id, reason, details })
    toast.show('Thanks, your report was submitted')
    reportOverride.value = null
    reportKey.value += 1
  } catch (e) {
    toast.show(e?.message || 'Could not send your report', 'error')
  } finally {
    reporting.value = false
  }
}

const isFavorite = computed(() => favoriteIds.value.includes(movie.value?.id))

async function toggleFavorite() {
  if (!requireLogin('save favorites')) return
  const id = movie.value.id
  const adding = !isFavorite.value
  try {
    if (adding) await addFavorite(id)
    else await removeFavorite(id)
    await refreshFavorites()
    toast.show(adding ? 'Added to your favorites' : 'Removed from your favorites')
  } catch (e) {
    toast.show(e?.message || 'Could not update your favorites', 'error')
  }
}

const watchlistItem = computed(() => watchlist.value.find((w) => w.movieId === movie.value?.id) ?? null)

const statusOptions = computed(() => {
  const current = watchlistItem.value?.status
  const options = WATCHLIST_STATUSES.map(({ value, label }) => ({ value, label: `In Watchlist · ${label}` }))
  if (current && !WATCHLIST_STATUSES.some((s) => s.value === current)) {
    options.push({ value: current, label: `In Watchlist · ${current}` })
  }
  options.push({ value: 'remove', label: 'Remove from Watchlist' })
  return options
})

async function handleAdd(target) {
  if (!target || !requireLogin('add movies to your watchlist')) return
  if (watchlist.value.some((w) => w.movieId === target.id)) {
    toast.show(`${target.title} is already in your watchlist`)
    return
  }
  try {
    await addToWatchlist(target.id)
    await refreshWatchlist()
    toast.show(`${target.title} added to your watchlist`)
  } catch {
    toast.show('Could not update your watchlist', 'error')
  }
}

async function changeStatus(value) {
  const id = movie.value.id
  try {
    if (value === 'remove') {
      await removeFromWatchlist(id)
      toast.show('Removed from your watchlist')
    } else {
      await updateWatchlistStatus(id, value)
      toast.show('Watchlist status updated')
    }
    await refreshWatchlist()
  } catch {
    toast.show('Could not update your watchlist', 'error')
  }
}

const statusModel = computed({
  get: () => watchlistItem.value?.status ?? '',
  set: (value) => changeStatus(value),
})
</script>

<template>
  <main class="container detail">
    <!-- Loading -->
    <div v-if="state === 'loading'" class="detail__loading" aria-busy="true">
      <SkeletonLoader height="340px" radius="var(--radius-lg)" />
      <div class="detail__grid">
        <div class="detail__skeleton-main">
          <SkeletonLoader height="120px" />
          <SkeletonLoader height="40px" />
          <SkeletonLoader height="160px" />
        </div>
        <SkeletonLoader height="220px" />
      </div>
    </div>

    <!-- Not found / error -->
    <section v-else-if="state !== 'ready'" class="detail__message">
      <h1>{{ state === 'notfound' ? 'Movie not found' : 'Something went wrong' }}</h1>
      <p>
        {{ state === 'notfound' ? 'We couldn’t find the movie you’re looking for.' : 'We couldn’t load this movie. Please try again.' }}
      </p>
      <BaseButton v-if="state === 'error'" @click="load(route.params.id)">Try again</BaseButton>
      <BaseButton v-else variant="secondary" @click="router.push('/')">Back to Home</BaseButton>
    </section>

    <!-- Detail -->
    <template v-else>
      <section class="hero">
        <div class="hero__backdrop" :style="backdropStyle" />
        <div class="hero__content">
          <div class="hero__poster">
            <img v-if="movie.poster" :src="movie.poster" :alt="movie.title" />
            <span v-else class="hero__placeholder">{{ movie.title }}</span>
          </div>

          <div class="hero__info">
            <h1 class="hero__title">{{ movie.title }}</h1>
            <div class="hero__meta">
              <span>{{ movie.year }}</span>
              <span v-if="runtimeLabel" class="hero__runtime">{{ runtimeLabel }}</span>
              <BaseTag v-if="movie.certification" :label="movie.certification" />
              <BaseTag v-if="movie.hd" label="HD" />
            </div>
            <div class="hero__genres">
              <BaseTag v-for="g in movie.genres ?? []" :key="g" :label="g" class="hero__genre" />
            </div>
            <p v-if="movie.synopsis" class="hero__synopsis">{{ movie.synopsis }}</p>
          </div>
        </div>
      </section>

      <div class="detail__grid">
        <div class="detail__main">
          <!-- Score box + actions -->
          <section class="panel score-box" aria-label="FrameRate score">
            <div class="score-box__stats">
              <div class="score-box__head">
                <ScoreBadge v-if="hasScore" :score="movie.score" />
                <span v-else class="muted">Not rated yet</span>
                <span v-if="hasRatings" class="muted">{{ movie.ratings.toLocaleString() }} ratings</span>
              </div>
              <p class="muted">FrameRate score</p>

              <div class="score-box__bars">
                <template v-if="distribution.hasData">
                  <div v-for="row in distribution.rows" :key="row.star" class="bar">
                    <span class="bar__label">{{ row.star }}★</span>
                    <span class="bar__track" role="presentation">
                      <span class="bar__fill" :style="{ width: row.pct + '%' }" />
                    </span>
                    <span class="bar__pct">{{ row.pct }}%</span>
                  </div>
                </template>
                <p v-else class="muted">Rating breakdown not available.</p>
              </div>
            </div>

            <div class="score-box__actions">
              <BaseButton variant="secondary" @click="onRateReview">Rate &amp; Review</BaseButton>

              <BaseDropdown v-if="watchlistItem" v-model="statusModel" :options="statusOptions" />
              <BaseButton v-else variant="secondary" @click="handleAdd(movie)">+ Add to Watchlist</BaseButton>

              <BaseButton variant="secondary" :aria-pressed="isFavorite" @click="toggleFavorite">
                {{ isFavorite ? '♥ Favorited' : '♡ Add to Favorites' }}
              </BaseButton>
            </div>
          </section>

          <!-- Tabs -->
          <BaseTabs v-model="activeTab" :tabs="tabs" />

          <section v-if="activeTab === 'overview'" class="tab-panel">
            <dl class="facts">
              <div><dt>Released</dt><dd>{{ movie.year }}</dd></div>
              <div v-if="runtimeLabel"><dt>Runtime</dt><dd>{{ runtimeLabel }}</dd></div>
              <div v-if="movie.genres?.length"><dt>Genres</dt><dd>{{ movie.genres.join(', ') }}</dd></div>
              <div v-if="movie.certification"><dt>Rated</dt><dd>{{ movie.certification }}</dd></div>
              <div v-if="movie.hd"><dt>Quality</dt><dd>HD</dd></div>
            </dl>
            <p v-if="movie.synopsis" class="tab-panel__text">{{ movie.synopsis }}</p>
          </section>

          <section v-else-if="activeTab === 'reviews'" class="tab-panel">
            <p v-if="!textReviews.length" class="muted">No reviews yet. Be the first to rate and review this movie.</p>
            <div v-else class="reviews">
              <ReviewCard
                v-for="r in visibleReviews"
                :key="r.id"
                :review="r"
                :helped="isHelped(r)"
                :own="isOwn(r)"
                @helpful="handleHelpful"
                @report="onReportReview"
                @edit="onEditReview"
                @delete="onDeleteReview"
              />
              <BaseButton
                v-if="textReviews.length > visibleCount"
                variant="secondary"
                class="reviews__more"
                @click="visibleCount += PAGE_SIZE"
              >Show more reviews ({{ textReviews.length - visibleCount }} more)</BaseButton>
            </div>
          </section>

          <section v-else class="tab-panel">
            <div v-if="similar.length" class="similar">
              <MovieCard v-for="m in similar" :key="m.id" :movie="m" @add="handleAdd" />
            </div>
            <p v-else class="muted">No similar movies found.</p>
          </section>
        </div>

        <!-- Where to Watch -->
        <aside class="panel watch" aria-label="Where to Watch">
          <h2 class="panel__title">Where to Watch</h2>

          <template v-if="visibleProviderGroups.length">
            <div v-for="g in visibleProviderGroups" :key="g.key" class="watch__group">
              <h3 class="watch__label">{{ g.label }}</h3>
              <div class="watch__tags">
                <BaseTag
                  v-for="p in g.items"
                  :key="p.name"
                  :class="{ 'watch__mine': p.mine }"
                  :title="p.mine ? 'One of your streaming services' : undefined"
                >
                  <span v-if="p.mine" aria-hidden="true">✓ </span>{{ p.name }}<span v-if="p.mine" class="sr-only"> (your service)</span>
                </BaseTag>
              </div>
            </div>
            <p v-if="hasMyService" class="watch__legend">✓ = one of your streaming services</p>
          </template>
          <p v-else class="muted">No streaming information available.</p>

          <p class="watch__credit">
            Streaming data by
            <a href="https://www.justwatch.com" target="_blank" rel="noopener noreferrer">JustWatch</a>
          </p>
        </aside>
      </div>

      <!-- Quick Access: rate and review. Gone once you have written a review (use Edit / Delete on it) -->
      <section v-if="!ownReview || reportTarget" ref="quickAccessEl" class="quick" aria-label="Quick Access">
        <h2 class="quick__title">Quick Access</h2>
        <div class="quick__grid">
          <RateReviewPanel
            v-if="!ownReview"
            :movie="movie"
            :subtitle="movieSubtitle"
            :review="ownEntry"
            :busy="saving"
            @submit="handleSubmitReview"
            @remove="handleRemoveRating"
          />
          <ReportPanel
            v-if="reportTarget"
            :key="reportKey"
            :target="reportTarget"
            :busy="reporting"
            @submit="handleSubmitReport"
            @cancel="reportOverride = null"
          />
        </div>
      </section>

      <ReviewEditDialog
        :open="editOpen"
        :movie="movie"
        :subtitle="movieSubtitle"
        :review="ownReview"
        :busy="saving"
        @close="editOpen = false"
        @submit="submitEdit"
      />
      <ConfirmDialog
        :open="deleteOpen"
        title="Delete review"
        message="Are you sure you want to delete your review?"
        detail="Your star rating will be removed too."
        confirm-label="Delete"
        :busy="deleting"
        @close="deleteOpen = false"
        @confirm="confirmDeleteReview"
      />
    </template>
  </main>
</template>

<style scoped>
.detail { padding-top: var(--space-6); padding-bottom: var(--space-8); }
.muted { color: var(--color-text-muted); font-size: var(--text-sm); }

/* Loading + message states */
.detail__loading { display: flex; flex-direction: column; gap: var(--space-6); }
.detail__skeleton-main { display: flex; flex-direction: column; gap: var(--space-4); }
.detail__message { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); padding: var(--space-8) 0; }
.detail__message h1 { font-family: var(--font-heading); font-size: var(--text-xl); }
.detail__message p { color: var(--color-text-muted); }

/* Hero */
.hero { position: relative; overflow: hidden; margin-bottom: var(--space-6); }
.hero__backdrop {
  position: absolute; inset: 0;
  background: linear-gradient(135deg, var(--color-surface-hover), var(--color-bg));
  background-size: cover; background-position: center;
}
.hero__backdrop::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(to top, var(--color-bg) 0%, rgba(11, 18, 32, 0.35) 100%);
}
.hero__content { position: relative; display: flex; gap: var(--space-6); align-items: flex-start; padding: var(--space-4); min-height: 300px; }
.hero__poster {
  flex-shrink: 0; width: 150px; aspect-ratio: 2 / 3;
  border-radius: var(--radius-sm); overflow: hidden;
  background: var(--color-surface); border: 1px solid var(--color-border);
  box-shadow: var(--shadow-card);
  display: flex; align-items: center; justify-content: center;
}
.hero__poster img { width: 100%; height: 100%; object-fit: cover; }
.hero__placeholder { padding: var(--space-3); text-align: center; color: var(--color-text-muted); font-size: var(--text-sm); }
.hero__info { display: flex; flex-direction: column; gap: var(--space-3); min-width: 0; }
.hero__title { font-family: var(--font-body); font-size: var(--text-2xl); font-weight: 700; line-height: 1.1; }
.hero__meta { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-4); font-size: var(--text-lg); font-weight: 600; }
.hero__runtime { padding-left: var(--space-4); border-left: 2px solid var(--color-text-muted); }
.hero__genres { display: flex; flex-wrap: wrap; gap: var(--space-3); }
.hero__genres .hero__genre {
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-lg);
  font-size: var(--text-md); font-weight: 600;
}
.hero__synopsis { max-width: 55ch; font-size: var(--text-sm); line-height: 1.6; }

/* Layout */
.detail__grid { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: var(--space-6); align-items: start; }
.detail__main { display: flex; flex-direction: column; gap: var(--space-6); min-width: 0; }

.panel { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: var(--space-6); }
.panel__title { font-size: var(--text-lg); margin-bottom: var(--space-3); }

/* Score box + actions */
.score-box { display: grid; grid-template-columns: minmax(0, 1fr) 260px; gap: var(--space-6); }
.score-box__stats { display: flex; flex-direction: column; gap: var(--space-1); }
.score-box__head { display: flex; align-items: center; gap: var(--space-3); }
.score-box__bars { display: flex; flex-direction: column; gap: var(--space-2); margin-top: var(--space-3); }
.bar { display: grid; grid-template-columns: 28px minmax(0, 1fr) 40px; align-items: center; gap: var(--space-3); font-size: var(--text-sm); }
.bar__label { color: var(--color-text-muted); }
.bar__track { height: 8px; border-radius: var(--radius-pill); background: var(--color-border); overflow: hidden; }
.bar__fill { display: block; height: 100%; background: var(--color-primary); border-radius: var(--radius-pill); }
.bar__pct { text-align: right; color: var(--color-text-muted); }
.score-box__actions {
  display: flex; flex-direction: column; justify-content: center; gap: var(--space-3);
  padding-left: var(--space-6); border-left: 1px solid var(--color-border);
}

/* Tabs */
.tab-panel { display: flex; flex-direction: column; gap: var(--space-4); }
.tab-panel__text { max-width: 70ch; line-height: 1.6; }
.facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: var(--space-4); }
.facts dt { color: var(--color-text-muted); font-size: var(--text-sm); }
.facts dd { font-weight: 600; }
.reviews { display: flex; flex-direction: column; }
.reviews__more { align-self: center; margin-top: var(--space-4); }
.similar { display: flex; flex-wrap: wrap; gap: var(--space-6); }

/* Quick Access */
.quick { margin-top: var(--space-8); scroll-margin-top: calc(var(--navbar-height) + var(--space-4)); }
.quick__title { font-size: var(--text-xl); margin-bottom: var(--space-4); }
.quick__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: var(--space-6); align-items: start; }

/* Where to Watch */
.watch__group { margin-top: var(--space-4); }
.watch__label { font-family: var(--font-body); font-size: var(--text-md); font-weight: 600; margin-bottom: var(--space-2); }
.watch__tags { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.watch__tags :deep(.watch__mine) {
  border-color: var(--color-nav-active);
  color: var(--color-nav-active);
  font-weight: 600;
}
.watch__legend { margin-top: var(--space-4); color: var(--color-text-muted); font-size: var(--text-sm); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.watch__credit { margin-top: var(--space-6); padding-top: var(--space-4); border-top: 1px solid var(--color-border); color: var(--color-text-muted); font-size: var(--text-sm); }
.watch__credit a { color: var(--color-nav-active); }
.watch__credit a:hover { text-decoration: underline; }

@media (max-width: 900px) {
  .quick__grid { grid-template-columns: minmax(0, 1fr); }
  .detail__grid { grid-template-columns: minmax(0, 1fr); }
  .hero__content { flex-direction: column; }
  .hero__poster { width: 120px; }
  .hero__title { font-size: var(--text-xl); }
  .score-box { grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
  .score-box__actions { padding-left: 0; border-left: 0; padding-top: var(--space-4); border-top: 1px solid var(--color-border); }
}
</style>
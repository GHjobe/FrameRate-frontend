<script setup>
import { computed, ref } from 'vue'
import { getFlaggedMovies, resolveFlag } from '@/api/suspicion'
import { useToastStore } from '@/stores/toast'
import BaseButton from '@/components/BaseButton.vue'
import BaseTextarea from '@/components/BaseTextarea.vue'
import SkeletonLoader from '@/components/SkeletonLoader.vue'

const MAX_NOTE = 500
const HIGH_SCORE = 80 // at or above this the score is shown in the "danger" color

const toast = useToastStore()

const state = ref('loading') // loading | ready | error
const flags = ref([])
const selectedId = ref(null)
const note = ref('')
const noteError = ref('')
const busy = ref(false)

// Only movies that still need a decision; load() already sorted them by score.
const queue = computed(() => flags.value.filter((f) => f.status === 'open'))
const selected = computed(() => queue.value.find((f) => f.id === selectedId.value) ?? null)

const label = (f) => `${f.title} (${f.year})`
const scoreClass = (score) => (score >= HIGH_SCORE ? 'is-high' : 'is-medium')

function select(id) {
  if (id === selectedId.value) return
  selectedId.value = id
  note.value = ''
  noteError.value = ''
}

// ---- Ratings-per-day chart (plain SVG, no chart library) ----
const CHART = { width: 320, height: 130, top: 10, bottom: 22 }
const bars = computed(() => {
  const days = selected.value?.daily ?? []
  const max = Math.max(1, ...days.map((d) => d.count))
  const slot = CHART.width / Math.max(days.length, 1)
  const plotHeight = CHART.height - CHART.top - CHART.bottom
  return days.map((d, i) => {
    const h = Math.max(1, (d.count / max) * plotHeight)
    return { ...d, x: i * slot + slot * 0.15, width: slot * 0.7, y: CHART.top + plotHeight - h, height: h, peak: d.count === max }
  })
})
const peakDay = computed(() => bars.value.find((b) => b.peak) ?? null)
const shortDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const chartSummary = computed(() =>
  peakDay.value
    ? `Ratings per day for ${selected.value.title}. Peak: ${peakDay.value.count} ratings on ${shortDate(peakDay.value.date)}.`
    : '',
)

async function load() {
  state.value = 'loading'
  try {
    flags.value = (await getFlaggedMovies()) ?? []
    select(queue.value[0]?.id ?? null)
    state.value = 'ready'
  } catch {
    state.value = 'error'
  }
}

const DONE_MESSAGE = { confirm: 'Flag confirmed', dismiss: 'Flag dismissed' }

async function act(action) {
  const flag = selected.value
  if (!flag || busy.value) return
  if (!note.value.trim()) {
    noteError.value = 'A note is required.'
    return
  }
  if (note.value.length > MAX_NOTE) {
    noteError.value = `Notes can be up to ${MAX_NOTE} characters.`
    return
  }
  busy.value = true
  try {
    const updated = await resolveFlag(flag.id, { action, note: note.value })
    // After the change, move on to the next movie that is still open.
    const index = queue.value.findIndex((f) => f.id === flag.id)
    flags.value = flags.value.map((f) => (f.id === updated.id ? updated : f))
    const next = queue.value[index] ?? queue.value[index - 1] ?? null
    selectedId.value = null
    select(next?.id ?? null)
    toast.show(DONE_MESSAGE[action])
  } catch (e) {
    toast.show(e?.message || 'Could not save this decision', 'error')
  } finally {
    busy.value = false
  }
}

load()
</script>

<template>
  <div class="sus">
    <div v-if="state === 'loading'" class="sus__loading" aria-busy="true">
      <SkeletonLoader height="48px" />
      <SkeletonLoader height="48px" />
      <SkeletonLoader height="48px" />
    </div>

    <div v-else-if="state === 'error'" class="sus__message">
      <p>We couldn’t load the flagged movies. Please try again.</p>
      <BaseButton @click="load">Try again</BaseButton>
    </div>

    <div v-else class="sus__grid">
      <!-- Table -->
      <div class="card">
        <p v-if="!queue.length" class="card__empty">No flagged movies to review. Nice work!</p>
        <div v-else class="table-wrap">
          <table class="st">
            <thead>
              <tr>
                <th class="st__movie">Movie</th>
                <th>Suspicion Score</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="f in queue" :key="f.id" :class="{ 'is-selected': f.id === selectedId }" @click="select(f.id)">
                <td class="st__movie">
                  <button type="button" class="st__pick" :aria-pressed="f.id === selectedId" @click.stop="select(f.id)">
                    {{ label(f) }}
                  </button>
                </td>
                <td class="st__score">
                  <span :class="['score', scoreClass(f.score)]">{{ f.score }}/100</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Side panel -->
      <aside class="card panel" aria-labelledby="sus-title">
        <p v-if="!selected" class="panel__empty">Select a movie to review it.</p>

        <template v-else>
          <header>
            <h2 id="sus-title" class="panel__title">{{ selected.title }}</h2>
            <p class="panel__alert">Alert Level: <span :class="['score', scoreClass(selected.score)]">{{ selected.score }}</span></p>
          </header>

          <section aria-labelledby="sus-why">
            <h3 id="sus-why" class="panel__heading">Why was this flagged?</h3>
            <ul class="signals">
              <li v-for="s in selected.signals" :key="s" class="signal">{{ s }}</li>
            </ul>
          </section>

          <section aria-labelledby="sus-chart">
            <h3 id="sus-chart" class="panel__heading">Ratings per day</h3>
            <svg
              class="chart"
              :viewBox="`0 0 ${CHART.width} ${CHART.height}`"
              role="img"
              :aria-label="chartSummary"
              preserveAspectRatio="xMidYMid meet"
            >
              <rect
                v-for="b in bars"
                :key="b.date"
                :class="['chart__bar', { 'is-peak': b.peak }]"
                :x="b.x" :y="b.y" :width="b.width" :height="b.height" rx="2"
              >
                <title>{{ shortDate(b.date) }}: {{ b.count }} ratings</title>
              </rect>
              <text class="chart__label" :x="0" :y="CHART.height - 6">{{ bars.length ? shortDate(bars[0].date) : '' }}</text>
              <text class="chart__label" :x="CHART.width" :y="CHART.height - 6" text-anchor="end">{{ bars.length ? shortDate(bars[bars.length - 1].date) : '' }}</text>
              <text v-if="peakDay" class="chart__peak" :x="peakDay.x + peakDay.width / 2" :y="Math.max(peakDay.y - 3, 9)" text-anchor="middle">{{ peakDay.count }}</text>
            </svg>
          </section>

          <section aria-labelledby="sus-ratings">
            <h3 id="sus-ratings" class="panel__heading">Flagged ratings</h3>
            <div class="table-wrap">
              <table class="rt">
                <thead>
                  <tr><th>User</th><th>Stars</th><th>Date</th><th>Account age</th></tr>
                </thead>
                <tbody>
                 <tr v-for="r in selected.ratings" :key="r.reviewId">
                    <td>{{ r.user }}</td>
                    <td><span :aria-label="`${r.stars} out of 5`">★ {{ r.stars }}</span></td>
                    <td class="rt__nowrap">{{ shortDate(r.date) }}</td>
                    <td>{{ r.accountAge }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <div class="panel__note">
            <BaseTextarea
              v-model="note"
              label="Moderator note (required)"
              placeholder="Why are you making this decision?"
              :rows="3"
              :error="noteError"
              :disabled="busy"
              @update:modelValue="noteError = ''"
            />
            <p :class="['panel__count', { 'is-over': note.length > MAX_NOTE }]">{{ note.length }}/{{ MAX_NOTE }}</p>
          </div>

          <div class="panel__actions">
            <BaseButton variant="secondary" :disabled="busy" @click="act('dismiss')">Dismiss</BaseButton>
            <BaseButton variant="danger" :disabled="busy" @click="act('confirm')">Confirm</BaseButton>
          </div>
        </template>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.sus__loading { display: flex; flex-direction: column; gap: var(--space-3); }
.sus__message { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); color: var(--color-text-muted); }
.sus__grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: var(--space-6); align-items: start; }

.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  overflow: hidden;
}
.card__empty { padding: var(--space-8) var(--space-6); text-align: center; color: var(--color-text-muted); }
.table-wrap { overflow-x: auto; }

.st { width: 100%; border-collapse: collapse; }
.st th {
  padding: var(--space-3) var(--space-4);
  color: var(--color-text-muted); font-size: var(--text-sm); font-weight: 600; text-align: center;
  border-bottom: 1px solid var(--color-border);
}
.st td { padding: var(--space-4); vertical-align: middle; }
.st tbody tr { cursor: pointer; transition: background 0.15s; }
.st tbody tr + tr td { border-top: 1px solid var(--color-border); }
.st tbody tr:hover, .st tbody tr.is-selected { background: var(--color-surface-hover); }
.st .st__movie { text-align: left; }
.st__pick { background: none; padding: 0; color: inherit; text-align: left; font-weight: 600; font-size: var(--text-sm); }
.st__pick:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
.st__score { text-align: center; }

.score { font-weight: 700; font-size: var(--text-sm); }
.score.is-high { color: var(--color-danger); }
.score.is-medium { color: var(--color-warning, #e0a040); }

.panel { display: flex; flex-direction: column; gap: var(--space-5, 20px); padding: var(--space-5, 20px); }
.panel__empty { color: var(--color-text-muted); font-size: var(--text-sm); }
.panel__title { font-size: var(--text-lg); }
.panel__alert { color: var(--color-text-muted); font-size: 0.75rem; }
.panel__heading { margin-bottom: var(--space-2); color: var(--color-text-muted); font-family: var(--font-body); font-size: var(--text-sm); font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }

.signals { list-style: none; display: flex; flex-direction: column; gap: var(--space-2); padding: 0; margin: 0; }
.signal { padding: var(--space-3); background: var(--color-bg); border-radius: var(--radius-md); font-size: var(--text-sm); }

.chart { width: 100%; height: auto; display: block; }
.chart__bar { fill: var(--color-text-muted); opacity: 0.55; }
.chart__bar.is-peak { fill: var(--color-danger); opacity: 1; }
.chart__label { fill: var(--color-text-muted); font-size: 9px; }
.chart__peak { fill: var(--color-text); font-size: 10px; font-weight: 700; }

.rt { width: 100%; border-collapse: collapse; font-size: 0.75rem; }
.rt th { padding: var(--space-2); color: var(--color-text-muted); font-weight: 600; text-align: left; border-bottom: 1px solid var(--color-border); }
.rt td { padding: var(--space-2); }
.rt tbody tr + tr td { border-top: 1px solid var(--color-border); }
.rt__nowrap { white-space: nowrap; }

.panel__count { text-align: right; margin-top: var(--space-1); color: var(--color-text-muted); font-size: 0.75rem; }
.panel__count.is-over { color: var(--color-danger); }
.panel__actions { display: flex; justify-content: space-between; gap: var(--space-3); }
.panel__actions :deep(button) { flex: 1; }

@media (max-width: 900px) {
  .sus__grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
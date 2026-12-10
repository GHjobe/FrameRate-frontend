<script setup>
import { computed, ref } from 'vue'
import { getReports, resolveReport } from '@/api/reports'
import { useToastStore } from '@/stores/toast'
import BaseButton from '@/components/BaseButton.vue'
import BaseTextarea from '@/components/BaseTextarea.vue'
import SkeletonLoader from '@/components/SkeletonLoader.vue'

const MAX_NOTE = 500
const EXCERPT_LENGTH = 60

const toast = useToastStore()

const state = ref('loading') // loading | ready | error
const reports = ref([])
const selectedId = ref(null)
const note = ref('')
const noteError = ref('')
const busy = ref(false)
const confirmingSuspend = ref(false)

// Only reports that still need a decision, newest first.
const queue = computed(() =>
  reports.value.filter((r) => r.status === 'open').sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
)
const selected = computed(() => queue.value.find((r) => r.id === selectedId.value) ?? null)

const fullText = (r) => r.excerpt || r.details || (r.type === 'movie' ? `Report about movie #${r.targetId}` : `Review #${r.targetId}`)
const excerpt = (r) => {
  const text = fullText(r)
  return text.length > EXCERPT_LENGTH ? `${text.slice(0, EXCERPT_LENGTH).trimEnd()}...` : text
}
const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

function select(id) {
  if (id === selectedId.value) return
  selectedId.value = id
  note.value = ''
  noteError.value = ''
  confirmingSuspend.value = false
}

async function load() {
  state.value = 'loading'
  try {
    reports.value = (await getReports()) ?? []
    select(queue.value[0]?.id ?? null)
    state.value = 'ready'
  } catch {
    state.value = 'error'
  }
}

const DONE_MESSAGE = {
  dismiss: 'Report dismissed',
  hide: 'Review hidden',
  suspend: 'User suspended',
}

async function act(action) {
  const report = selected.value
  if (!report || busy.value) return
  if (!note.value.trim()) {
    noteError.value = 'A note is required.'
    confirmingSuspend.value = false
    return
  }
  if (note.value.length > MAX_NOTE) {
    noteError.value = `Notes can be up to ${MAX_NOTE} characters.`
    return
  }
  busy.value = true
  try {
    const updated = await resolveReport(report.id, { action, note: note.value })
    // After the change, move on to the next report that is still open.
    const index = queue.value.findIndex((r) => r.id === report.id)
    reports.value = reports.value.map((r) => (r.id === report.id ? { ...r, status: updated.status } : r))
    // Hiding a review or suspending its author settles every open report on that review.
    if (action !== 'dismiss') {
      reports.value = reports.value.map((r) =>
        r.targetId === report.targetId && r.status === 'open' ? { ...r, status: updated.status } : r,
      )
    }
    const next = queue.value[index] ?? queue.value[index - 1] ?? null
    selectedId.value = null
    select(next?.id ?? null)
    toast.show(DONE_MESSAGE[action])
  } catch (e) {
    toast.show(e?.message || 'Could not save this decision', 'error')
  } finally {
    busy.value = false
    confirmingSuspend.value = false
  }
}

load()
</script>

<template>
  <div class="queue">
    <div v-if="state === 'loading'" class="queue__loading" aria-busy="true">
      <SkeletonLoader height="48px" />
      <SkeletonLoader height="48px" />
      <SkeletonLoader height="48px" />
    </div>

    <div v-else-if="state === 'error'" class="queue__message">
      <p>We couldn’t load the reports. Please try again.</p>
      <BaseButton @click="load">Try again</BaseButton>
    </div>

    <div v-else class="queue__grid">
      <!-- Table -->
      <div class="card">
        <p v-if="!queue.length" class="card__empty">No open reports. Nice work!</p>
        <div v-else class="table-wrap">
          <table class="rq">
            <thead>
              <tr>
                <th class="rq__excerpt">Review Excerpt</th>
                <th>Reporter</th>
                <th>Reason</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="r in queue"
                :key="r.id"
                :class="{ 'is-selected': r.id === selectedId }"
                @click="select(r.id)"
              >
                <td class="rq__excerpt">
                  <button type="button" class="rq__pick" :aria-pressed="r.id === selectedId" @click.stop="select(r.id)">
                    {{ excerpt(r) }}
                  </button>
                </td>
                <td class="rq__cell">{{ r.reporter }}</td>
                <td class="rq__cell">{{ r.reason }}</td>
                <td class="rq__cell rq__date">{{ formatDate(r.createdAt) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Side panel -->
      <aside class="card panel" aria-labelledby="panel-title">
        <h2 id="panel-title" class="panel__title">{{ selected?.type === 'movie' ? 'Report Details' : 'Review Details' }}</h2>

        <p v-if="!selected" class="panel__empty">Select a report to review it.</p>

        <template v-else>
          <blockquote class="panel__text">“{{ fullText(selected) }}”</blockquote>
          <p class="panel__meta">
            <template v-if="selected.reviewAuthor">By <strong>{{ selected.reviewAuthor }}</strong> · </template>
            Reported by <strong>{{ selected.reporter }}</strong> for {{ selected.reason }}
          </p>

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

            <!-- Hiding a review and suspending its author only make sense for review reports -->
            <template v-if="selected.type === 'review'">
              <BaseButton variant="secondary" :disabled="busy" @click="act('hide')">Hide Review</BaseButton>

              <div v-if="confirmingSuspend" class="panel__confirm" role="group" aria-label="Confirm suspend">
                <span>Suspend {{ selected.reviewAuthor || 'this user' }}?</span>
                <BaseButton variant="danger" :disabled="busy" @click="act('suspend')">Yes, suspend</BaseButton>
                <BaseButton variant="text" @click="confirmingSuspend = false">No</BaseButton>
              </div>
              <BaseButton v-else variant="danger" :disabled="busy" @click="confirmingSuspend = true">Suspend User</BaseButton>
            </template>
          </div>
        </template>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.queue__loading { display: flex; flex-direction: column; gap: var(--space-3); }
.queue__message { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); color: var(--color-text-muted); }
.queue__grid { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: var(--space-6); align-items: start; }

.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  overflow: hidden;
}
.card__empty { padding: var(--space-8) var(--space-6); text-align: center; color: var(--color-text-muted); }

.table-wrap { overflow-x: auto; }
.rq { width: 100%; min-width: 600px; border-collapse: collapse; }
.rq th {
  padding: var(--space-3) var(--space-4);
  color: var(--color-text-muted); font-size: var(--text-sm); font-weight: 600; text-align: center;
  border-bottom: 1px solid var(--color-border);
}
.rq td { padding: var(--space-3) var(--space-4); vertical-align: middle; }
.rq tbody tr { cursor: pointer; transition: background 0.15s; }
.rq tbody tr + tr td { border-top: 1px solid var(--color-border); }
.rq tbody tr:hover, .rq tbody tr.is-selected { background: var(--color-surface-hover); }
.rq .rq__excerpt { text-align: left; width: 38%; }
.rq__pick { background: none; padding: 0; color: inherit; text-align: left; font-weight: 600; font-size: var(--text-sm); overflow-wrap: anywhere; }
.rq__pick:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
.rq__cell { text-align: center; font-weight: 600; font-size: var(--text-sm); }
.rq__date { white-space: nowrap; }

.panel { display: flex; flex-direction: column; gap: var(--space-4); padding: var(--space-5, 20px); }
.panel__title { font-size: var(--text-lg); color: var(--color-text-muted); }
.panel__empty { color: var(--color-text-muted); font-size: var(--text-sm); }
.panel__text {
  margin: 0; padding: var(--space-4); min-height: 120px;
  background: var(--color-bg); border-radius: var(--radius-md);
  font-size: var(--text-sm); overflow-wrap: anywhere;
}
.panel__meta { color: var(--color-text-muted); font-size: 0.75rem; overflow-wrap: anywhere; }
.panel__meta strong { color: var(--color-text); }
.panel__count { text-align: right; margin-top: var(--space-1); color: var(--color-text-muted); font-size: 0.75rem; }
.panel__count.is-over { color: var(--color-danger); }
.panel__actions { display: flex; flex-direction: column; gap: var(--space-3); }
.panel__actions :deep(button) { width: 100%; }
.panel__confirm { display: flex; flex-direction: column; gap: var(--space-2); font-size: var(--text-sm); text-align: center; }

@media (max-width: 900px) {
  .queue__grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
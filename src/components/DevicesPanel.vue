<script setup>
import { computed, ref } from 'vue'
import { approveDevice, getDevices, revokeDevice } from '@/api/devices'
import { useToastStore } from '@/stores/toast'
import BaseButton from '@/components/BaseButton.vue'
import BaseTextarea from '@/components/BaseTextarea.vue'
import SkeletonLoader from '@/components/SkeletonLoader.vue'

// Devices that were stopped from making a second account, and the devices already approved as shared.
// Pick one, write a note, then approve it as shared (or take the approval back).
const MAX_NOTE = 500

const toast = useToastStore()

const state = ref('loading') // loading | ready | error
const devices = ref([])
const selectedId = ref(null)
const note = ref('')
const noteError = ref('')
const busy = ref(false)

const selected = computed(() => devices.value.find((d) => d.id === selectedId.value) ?? null)
const accountsText = (d) => d.accounts.map((a) => a.username ?? `user #${a.userId}`).join(', ') || 'none'
const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'never'

function select(id) {
  if (id === selectedId.value) return
  selectedId.value = id
  note.value = ''
  noteError.value = ''
}

async function load() {
  state.value = 'loading'
  try {
    devices.value = await getDevices()
    if (!selected.value) select(devices.value[0]?.id ?? null)
    state.value = 'ready'
  } catch {
    state.value = 'error'
  }
}

async function act(approve) {
  const device = selected.value
  if (!device || busy.value) return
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
    const updated = approve ? await approveDevice(device.id, note.value) : await revokeDevice(device.id, note.value)
    devices.value = devices.value.map((d) => (d.id === updated.id ? updated : d))
    note.value = ''
    toast.show(approve ? 'Device approved as shared' : 'Approval removed')
  } catch (e) {
    toast.show(e?.message || 'Could not save this decision', 'error')
  } finally {
    busy.value = false
  }
}

load()
</script>

<template>
  <div class="dev">
    <div v-if="state === 'loading'" class="dev__loading" aria-busy="true">
      <SkeletonLoader height="48px" />
      <SkeletonLoader height="48px" />
    </div>

    <div v-else-if="state === 'error'" class="dev__message">
      <p>We couldn’t load the devices. Please try again.</p>
      <BaseButton @click="load">Try again</BaseButton>
    </div>

    <div v-else class="dev__grid">
      <div class="card">
        <p v-if="!devices.length" class="card__empty">
          No devices to review. A device shows up here when someone is stopped from making a second account on it.
        </p>
        <div v-else class="table-wrap">
          <table class="dt">
            <thead>
              <tr>
                <th>Device</th>
                <th>Accounts</th>
                <th>Blocked</th>
                <th>Last blocked</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in devices" :key="d.id" :class="{ 'is-selected': d.id === selectedId }" @click="select(d.id)">
                <td class="dt__cell">
                  <button type="button" class="dt__pick" :aria-pressed="d.id === selectedId" @click.stop="select(d.id)">
                    #{{ d.id }}
                  </button>
                </td>
                <td class="dt__cell">{{ accountsText(d) }}</td>
                <td class="dt__cell">{{ d.blockedAttempts }}</td>
                <td class="dt__cell dt__nowrap">{{ formatDate(d.lastBlockedAt) }}</td>
                <td class="dt__cell">{{ d.hasException ? 'Shared' : 'One account' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <aside class="card panel" aria-labelledby="dev-title">
        <h2 id="dev-title" class="panel__title">Device details</h2>
        <p v-if="!selected" class="panel__empty">Select a device to review it.</p>

        <template v-else>
          <p class="panel__text">
            Device #{{ selected.id }} has the accounts <strong>{{ accountsText(selected) }}</strong> and stopped
            {{ selected.blockedAttempts }} attempt{{ selected.blockedAttempts === 1 ? '' : 's' }} to make another one.
            <template v-if="selected.hasException"><br />Approved as shared: “{{ selected.exceptionNote }}”</template>
          </p>

          <div>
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
            <BaseButton v-if="selected.hasException" variant="danger" :disabled="busy" @click="act(false)">
              Remove approval
            </BaseButton>
            <BaseButton v-else :disabled="busy" @click="act(true)">Approve as shared device</BaseButton>
          </div>
        </template>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.dev__loading { display: flex; flex-direction: column; gap: var(--space-3); }
.dev__message { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); color: var(--color-text-muted); }
.dev__grid { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: var(--space-6); align-items: start; }

.card { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg); overflow: hidden; }
.card__empty { padding: var(--space-8) var(--space-6); text-align: center; color: var(--color-text-muted); }

.table-wrap { overflow-x: auto; }
.dt { width: 100%; min-width: 520px; border-collapse: collapse; }
.dt th {
  padding: var(--space-3) var(--space-4);
  color: var(--color-text-muted); font-size: var(--text-sm); font-weight: 600; text-align: center;
  border-bottom: 1px solid var(--color-border);
}
.dt td { padding: var(--space-3) var(--space-4); vertical-align: middle; }
.dt tbody tr { cursor: pointer; transition: background 0.15s; }
.dt tbody tr + tr td { border-top: 1px solid var(--color-border); }
.dt tbody tr:hover, .dt tbody tr.is-selected { background: var(--color-surface-hover); }
.dt__cell { text-align: center; font-weight: 600; font-size: var(--text-sm); overflow-wrap: anywhere; }
.dt__nowrap { white-space: nowrap; }
.dt__pick { background: none; padding: 0; color: inherit; font-weight: 600; font-size: var(--text-sm); }
.dt__pick:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }

.panel { display: flex; flex-direction: column; gap: var(--space-4); padding: var(--space-5, 20px); }
.panel__title { font-size: var(--text-lg); color: var(--color-text-muted); }
.panel__empty { color: var(--color-text-muted); font-size: var(--text-sm); }
.panel__text {
  margin: 0; padding: var(--space-4);
  background: var(--color-bg); border-radius: var(--radius-md);
  font-size: var(--text-sm); overflow-wrap: anywhere; line-height: 1.5;
}
.panel__count { text-align: right; margin-top: var(--space-1); color: var(--color-text-muted); font-size: 0.75rem; }
.panel__count.is-over { color: var(--color-danger); }
.panel__actions { display: flex; flex-direction: column; gap: var(--space-3); }
.panel__actions :deep(button) { width: 100%; }

@media (max-width: 900px) {
  .dev__grid { grid-template-columns: minmax(0, 1fr); }
}
</style>

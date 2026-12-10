<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import BaseButton from '@/components/BaseButton.vue'
import BaseTabs from '@/components/BaseTabs.vue'
import DevicesPanel from '@/components/DevicesPanel.vue'
import ReportsQueue from '@/components/ReportsQueue.vue'
import SuspicionDashboard from '@/components/SuspicionDashboard.vue'

const router = useRouter()
const auth = useAuthStore()

const TABS = [
  { key: 'reports', label: 'Reports Queue' },
  { key: 'suspicion', label: 'Suspicion Dashboard' },
  { key: 'devices', label: 'Shared Devices' },
]
const activeTab = ref('reports')
</script>

<template>
  <main class="container moderation">
    <section v-if="!auth.isModerator" class="moderation__denied" role="alert">
      <h1>Not authorized</h1>
      <p>This area is only for moderators.</p>
      <BaseButton @click="router.push({ name: 'home' })">Back to home</BaseButton>
    </section>

    <template v-else>
      <h1 class="moderation__title">Moderator Dashboard</h1>
      <BaseTabs v-model="activeTab" :tabs="TABS" />

      <div class="moderation__body">
        <ReportsQueue v-if="activeTab === 'reports'" />
        <SuspicionDashboard v-else-if="activeTab === 'suspicion'" />
        <DevicesPanel v-else />
      </div>
    </template>
  </main>
</template>

<style scoped>
.moderation { padding-top: var(--space-6); padding-bottom: var(--space-8); }
.moderation__title { font-family: var(--font-body); font-size: var(--text-2xl); margin-bottom: var(--space-4); }
.moderation__body { margin-top: var(--space-4); }

.moderation__denied { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); padding-top: var(--space-8); }
.moderation__denied h1 { font-family: var(--font-body); font-size: var(--text-xl); }
.moderation__denied p { color: var(--color-text-muted); }

/* Headings inside the tab components (ReportsQueue, SuspicionDashboard) */
.moderation :deep(h2),
.moderation :deep(h3) {
  font-family: var(--font-body);
}
</style>
<script setup>
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { resendVerification } from '@/api/auth'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import BaseButton from './BaseButton.vue'

// A strip under the navbar for people who have not verified their email yet.
// Until they do, the backend does not let them rate or review.
const route = useRoute()
const auth = useAuthStore()
const toast = useToastStore()
const sending = ref(false)

const show = computed(() => auth.isLoggedIn && auth.user?.emailVerified === false && route.name !== 'verify')

async function resend() {
  sending.value = true
  try {
    const result = await resendVerification()
    if (result.sent) toast.show('We sent you a new verification link')
    else await auth.refresh() // the backend says it is already verified (done in another browser)
  } catch (e) {
    toast.show(e.message, 'error')
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div v-if="show" class="verify-banner" role="status">
    <p>Verify your email to rate and review movies. We sent a link to your inbox.</p>
    <BaseButton variant="secondary" :disabled="sending" @click="resend">Resend link</BaseButton>
  </div>
</template>

<style scoped>
.verify-banner {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--space-4);
  padding: var(--space-2) var(--space-4);
  background: rgba(245, 158, 11, 0.12);
  border-bottom: 1px solid rgba(245, 158, 11, 0.4);
  font-size: var(--text-sm);
}
</style>

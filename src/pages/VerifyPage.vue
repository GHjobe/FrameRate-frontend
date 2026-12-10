<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { resendVerification, verifyEmail } from '@/api/auth'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import BaseButton from '@/components/BaseButton.vue'

// The link in the verification email lands here: /verify?token=...
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const toast = useToastStore()

const state = ref('verifying') // verifying | done | failed
const message = ref('')
const resending = ref(false)

async function verify() {
  const token = String(route.query.token || '')
  if (!token) {
    state.value = 'failed'
    message.value = 'This verification link is not complete. Open the link from your email again.'
    return
  }
  state.value = 'verifying'
  try {
    const user = await verifyEmail(token)
    // Only touch the current session when it is the same person who just verified.
    if (auth.user && auth.user.username === user.username) auth.markVerified()
    state.value = 'done'
  } catch (e) {
    state.value = 'failed'
    message.value = e.message
  }
}

async function resend() {
  resending.value = true
  try {
    const result = await resendVerification()
    toast.show(result.message)
  } catch (e) {
    toast.show(e.message, 'error')
  } finally {
    resending.value = false
  }
}

onMounted(verify)
</script>

<template>
  <main class="container verify">
    <section v-if="state === 'verifying'" class="verify__card" aria-busy="true">
      <h1>Verifying your email…</h1>
    </section>

    <section v-else-if="state === 'done'" class="verify__card">
      <div class="verify__icon verify__icon--ok" aria-hidden="true">✓</div>
      <h1>Email verified</h1>
      <p>Thanks! You can now rate and review movies.</p>
      <BaseButton v-if="auth.isLoggedIn" @click="router.push({ name: 'home' })">Start exploring</BaseButton>
      <BaseButton v-else @click="router.push({ name: 'login' })">Log in</BaseButton>
    </section>

    <section v-else class="verify__card" role="alert">
      <div class="verify__icon verify__icon--warn" aria-hidden="true">!</div>
      <h1>We couldn’t verify your email</h1>
      <p>{{ message }}</p>
      <BaseButton v-if="auth.isLoggedIn" :disabled="resending" @click="resend">Send me a new link</BaseButton>
      <BaseButton v-else @click="router.push({ name: 'login' })">Log in to get a new link</BaseButton>
    </section>
  </main>
</template>

<style scoped>
.verify { display: flex; justify-content: center; padding-top: var(--space-8); padding-bottom: var(--space-8); }
.verify__card {
  display: flex; flex-direction: column; align-items: center; gap: var(--space-4);
  max-width: 440px; width: 100%; text-align: center;
  background: var(--color-surface); border: 1px solid var(--color-border);
  border-radius: var(--radius-lg); padding: var(--space-8) var(--space-6);
}
.verify__card h1 { font-family: var(--font-heading); font-size: var(--text-xl); }
.verify__card p { color: var(--color-text-muted); }
.verify__icon {
  width: 48px; height: 48px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: var(--text-lg); font-weight: 700;
}
.verify__icon--ok { background: rgba(34, 197, 94, 0.15); color: #22c55e; }
.verify__icon--warn { background: rgba(245, 158, 11, 0.15); color: #f59e0b; }
</style>

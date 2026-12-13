<script setup>
import { reactive, ref, watch } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseInput from '@/components/BaseInput.vue'

// Edit profile: a new username and/or a new password. Both parts are optional, but something has to change.
// The page does the saving: this dialog emits `submit` with only what changed, and shows `errors`
// (a { username, currentPassword, newPassword } object from the backend) under the inputs.
const props = defineProps({
  open: Boolean,
  username: { type: String, default: '' },
  errors: { type: Object, default: () => ({}) },
  busy: Boolean,
})
const emit = defineEmits(['close', 'submit'])

const dialog = ref(null)
const form = reactive({ username: '', currentPassword: '', newPassword: '', confirm: '' })
const local = ref({}) // checks done here, before asking the server

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      Object.assign(form, { username: props.username, currentPassword: '', newPassword: '', confirm: '' })
      local.value = {}
      dialog.value?.showModal()
    } else if (dialog.value?.open) {
      dialog.value.close()
    }
  },
)

const shown = (field) => local.value[field] || props.errors[field] || ''

function onSubmit() {
  if (props.busy) return
  const changes = {}
  const problems = {}
  const name = form.username.trim()
  if (name !== props.username) changes.username = name

  const touchedPassword = form.currentPassword || form.newPassword || form.confirm
  if (touchedPassword) {
    if (!form.currentPassword) problems.currentPassword = 'Enter your current password.'
    if (!form.newPassword) problems.newPassword = 'Enter a new password.'
    else if (form.newPassword !== form.confirm) problems.confirm = 'The passwords do not match.'
    changes.currentPassword = form.currentPassword
    changes.newPassword = form.newPassword
  }
  if (!Object.keys(changes).length) problems.username = 'Change your username or enter a new password.'
  local.value = problems
  if (Object.keys(problems).length) return
  emit('submit', changes)
}
</script>

<template>
  <dialog
    ref="dialog"
    class="dialog"
    aria-labelledby="edit-profile-title"
    @close="emit('close')"
    @click.self="emit('close')"
  >
    <form class="dialog__content" @submit.prevent="onSubmit">
      <h2 id="edit-profile-title" class="dialog__title">Edit profile</h2>

      <BaseInput v-model="form.username" label="Username" :error="shown('username')" />

      <h3 class="dialog__section">Change password <span>(optional)</span></h3>
      <BaseInput v-model="form.currentPassword" label="Current password" type="password" :error="shown('currentPassword')" />
      <BaseInput v-model="form.newPassword" label="New password" type="password" :error="shown('newPassword')" />
      <BaseInput v-model="form.confirm" label="Confirm new password" type="password" :error="shown('confirm')" />

      <div class="dialog__actions">
        <BaseButton type="button" variant="secondary" @click="emit('close')">Cancel</BaseButton>
        <BaseButton type="submit" :disabled="busy">{{ busy ? 'Saving…' : 'Save' }}</BaseButton>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.dialog {
  width: min(440px, calc(100vw - 2 * var(--space-6)));
  max-height: calc(100vh - 2 * var(--space-6));
  padding: 0;
  background: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-card);
}
.dialog::backdrop { background: rgba(0, 0, 0, 0.6); }
.dialog__content { display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-6); }
.dialog__title { font-family: var(--font-body); font-size: var(--text-lg); font-weight: 700; margin-bottom: var(--space-2); }
.dialog__section { font-size: var(--text-base); font-weight: 600; margin-top: var(--space-4); }
.dialog__section span { color: var(--color-text-muted); font-weight: 400; font-size: var(--text-sm); }
.dialog__actions { display: flex; justify-content: flex-end; gap: var(--space-3); margin-top: var(--space-4); }
</style>

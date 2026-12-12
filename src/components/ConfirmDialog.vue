<script setup>
import { ref, watch } from 'vue'
import BaseButton from '@/components/BaseButton.vue'

// A small "are you sure?" popup. The page decides what happens on confirm.
const props = defineProps({
  open: Boolean,
  title: { type: String, default: 'Are you sure?' },
  message: { type: String, default: '' },
  detail: { type: String, default: '' }, // an extra, smaller line under the message
  confirmLabel: { type: String, default: 'Delete' },
  busy: Boolean,
})
const emit = defineEmits(['close', 'confirm'])

const dialog = ref(null)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) dialog.value?.showModal()
    else if (dialog.value?.open) dialog.value.close()
  },
)
</script>

<template>
  <dialog
    ref="dialog"
    class="dialog"
    aria-labelledby="confirm-title"
    @close="emit('close')"
    @click.self="emit('close')"
  >
    <div class="dialog__content">
      <h2 id="confirm-title" class="dialog__title">{{ title }}</h2>
      <p v-if="message" class="dialog__message">{{ message }}</p>
      <p v-if="detail" class="dialog__detail">{{ detail }}</p>

      <div class="dialog__actions">
        <BaseButton type="button" variant="secondary" :disabled="busy" @click="emit('close')">Cancel</BaseButton>
        <BaseButton type="button" variant="danger" :disabled="busy" @click="emit('confirm')">
          {{ busy ? 'Deleting…' : confirmLabel }}
        </BaseButton>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.dialog {
  width: min(420px, calc(100vw - 2 * var(--space-6)));
  padding: 0;
  background: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-card);
}
.dialog::backdrop { background: rgba(0, 0, 0, 0.6); }
.dialog__content { display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-6); }
.dialog__title { font-family: var(--font-body); font-size: var(--text-lg); font-weight: 700; }
.dialog__message { color: var(--color-text); }
.dialog__detail { color: var(--color-text-muted); font-size: var(--text-sm); }
.dialog__actions { display: flex; justify-content: flex-end; gap: var(--space-3); margin-top: var(--space-3); }
</style>

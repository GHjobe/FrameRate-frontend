<script setup>
import { ref, watch } from 'vue'
import RateReviewPanel from '@/components/RateReviewPanel.vue'

// The popup for editing your own review. It looks like the Rate & Review panel (poster, stars, text,
// "Contains spoilers"), without the delete button: deleting is done from the review itself.
const props = defineProps({
  open: Boolean,
  movie: { type: Object, required: true },
  subtitle: { type: String, default: '' },
  review: { type: Object, default: null },
  busy: Boolean,
})
const emit = defineEmits(['close', 'submit'])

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
    aria-label="Edit your review"
    @close="emit('close')"
    @click.self="emit('close')"
  >
    <!-- Only while open, so the form always starts from the latest saved review -->
    <RateReviewPanel
      v-if="open"
      :movie="movie"
      :subtitle="subtitle"
      :review="review"
      :busy="busy"
      :show-remove="false"
      require-text
      @submit="emit('submit', $event)"
      @cancel="emit('close')"
    />
  </dialog>
</template>

<style scoped>
.dialog {
  width: min(520px, calc(100vw - 2 * var(--space-6)));
  max-height: calc(100vh - 2 * var(--space-6));
  padding: 0;
  background: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-card);
}
.dialog::backdrop { background: rgba(0, 0, 0, 0.6); }
.dialog :deep(.rate) { border: none; }
</style>

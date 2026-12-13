<script setup>
defineProps({
  message: String,
  type: { type: String, default: 'success' }, // success | error
  actions: { type: Array, default: () => [] }, // [{ label, onClick }]
})
const emit = defineEmits(['close'])
function choose(action) {
  emit('close')
  action.onClick?.()
}
</script>

<template>
  <div :class="['toast', `toast--${type}`]" role="status">
    <span class="toast__text">{{ message }}</span>
    <span v-if="actions.length" class="toast__actions">
      <button v-for="(a, i) in actions" :key="a.label" type="button" :class="['toast__btn', { 'toast__btn--main': i === 0 }]" @click="choose(a)">
        {{ a.label }}
      </button>
    </span>
    <button type="button" class="toast__close" aria-label="Close" @click="emit('close')">×</button>
  </div>
</template>

<style scoped>
.toast {
  display: flex; align-items: center; justify-content: space-between; gap: var(--space-4);
  min-width: 260px;
  padding: var(--space-3) var(--space-4);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-left: 4px solid var(--color-score);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-card);
}
.toast--error { border-left-color: var(--color-danger); }
.toast__text { flex: 1; }
.toast__actions { display: flex; gap: var(--space-2); }
.toast__btn {
  padding: 4px var(--space-3); border-radius: var(--radius-pill);
  border: 1px solid var(--color-border); font-size: var(--text-sm); color: var(--color-text);
}
.toast__btn:hover { background: var(--color-surface-hover); }
.toast__btn--main { background: var(--color-primary); border-color: var(--color-primary); color: #1a1205; font-weight: 600; }
.toast__close { font-size: 20px; color: var(--color-text-muted); }
.toast__close:hover { color: var(--color-text); }
</style>
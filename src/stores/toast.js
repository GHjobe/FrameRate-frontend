import { defineStore } from 'pinia'

let nextId = 1

export const useToastStore = defineStore('toast', {
  state: () => ({ items: [] }),
  actions: {
    // actions (optional): buttons shown in the toast, e.g. [{ label: 'Confirm', onClick }, { label: 'No' }].
    // Clicking one runs its onClick (if any) and closes the toast. A toast with buttons stays longer.
    show(message, type = 'success', ms = 3000, actions = []) {
      const id = nextId++
      this.items.push({ id, message, type, actions })
      setTimeout(() => this.dismiss(id), actions.length ? Math.max(ms, 10000) : ms)
    },
    dismiss(id) {
      this.items = this.items.filter((t) => t.id !== id)
    },
  },
})
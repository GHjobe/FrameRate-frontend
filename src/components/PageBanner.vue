<script setup>
/**
 * Shared page banner (avatar + heading area), used by the Watchlist and Profile pages.
 * Put the content in the default slot. Pass `image` for a background picture.
 */
defineProps({ image: { type: String, default: '' } })
</script>

<template>
  <section class="banner" :style="image ? { '--banner-image': `url(${image})` } : null" :class="{ 'has-image': image }">
    <div class="container banner__inner">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.banner {
  background: linear-gradient(135deg, var(--color-surface-hover) 0%, var(--color-bg) 75%);
  border-bottom: 1px solid var(--color-border);
}
.banner.has-image {
  background:
    linear-gradient(180deg, rgba(10, 15, 22, 0.55) 0%, var(--color-bg) 100%),
    var(--banner-image) center / cover no-repeat;
}
.banner__inner { display: flex; align-items: center; gap: var(--space-8); padding-top: var(--space-8); padding-bottom: var(--space-8); }

@media (max-width: 700px) {
  .banner__inner { flex-direction: column; align-items: flex-start; gap: var(--space-4); }
}
</style>
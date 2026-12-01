<template>
  <div class="empty">
    <svg class="empty__art" viewBox="0 0 220 120" role="img" aria-label="Two people with no movies in common" xmlns="http://www.w3.org/2000/svg">
      <!-- left person -->
      <circle class="art-ring art-ring--left" cx="62" cy="60" r="36" />
      <circle class="art-person art-person--left" cx="62" cy="50" r="10" />
      <path class="art-person art-person--left" d="M46 84 Q62 62 78 84 Z" />
      <!-- right person -->
      <circle class="art-ring art-ring--right" cx="158" cy="60" r="36" />
      <circle class="art-person art-person--right" cx="158" cy="50" r="10" />
      <path class="art-person art-person--right" d="M142 84 Q158 62 174 84 Z" />
      <!-- the gap between them -->
      <line class="art-gap" x1="102" y1="60" x2="118" y2="60" />
    </svg>

    <h3 class="empty__title">Not enough shared movies yet</h3>
    <p class="empty__text">Rate more of the same movies as your party to see compatibility and recommendations.</p>
  </div>
</template>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-4);
  padding: var(--space-8) var(--space-6);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  text-align: center;
}
.empty__art { width: 220px; max-width: 100%; margin-bottom: var(--space-3); }

.art-ring { fill: var(--color-surface); stroke-width: 2; }
.art-ring--left { stroke: var(--color-nav-active); }
.art-ring--right { stroke: var(--color-primary); }
.art-person--left { fill: var(--color-nav-active); }
.art-person--right { fill: var(--color-primary); }
.art-gap {
  stroke: var(--color-border);
  stroke-width: 2;
  stroke-dasharray: 3 4;
  stroke-linecap: round;
}

.empty__title {
  font-family: var(--font-body);
  font-size: var(--text-lg);
  font-weight: 600;
}
.empty__text {
  max-width: 28rem;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}
</style>
<template>
  <div class="empty-state">
    <div class="empty-state__icon" aria-hidden="true">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="h-8 w-8">
        <path d="M3 7h18M3 12h18M3 17h12" stroke-linecap="round" />
      </svg>
    </div>
    <h3 v-if="title" class="empty-state__title">{{ title }}</h3>
    <p v-if="description" class="empty-state__description">{{ description }}</p>
    <div v-if="$slots.action" class="empty-state__action">
      <slot name="action" />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ title?: string; description?: string }>()
</script>

<style scoped>
.empty-state {
  text-align: center;
  padding: 2.5rem 1.5rem;
  border: 1px dashed var(--color-border-strong);
  border-radius: 0.75rem;
  background: var(--color-surface);
  color: var(--color-primary-500);
}
.empty-state__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  border-radius: 9999px;
  background: var(--color-primary-50);
  color: var(--color-primary-500);
  margin-bottom: 0.75rem;
}
.empty-state__title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-primary-900);
}
.empty-state__description { margin-top: 0.25rem; font-size: 0.9375rem; }
.empty-state__action { margin-top: 1rem; }
</style>

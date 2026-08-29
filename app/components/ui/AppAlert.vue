<template>
  <div :class="['app-alert', `app-alert--${variant}`]" role="status">
    <svg v-if="variant === 'success'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5" aria-hidden="true">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
    <svg v-else-if="variant === 'warning'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5" aria-hidden="true">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
    </svg>
    <svg v-else-if="variant === 'error'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5" aria-hidden="true">
      <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
    </svg>
    <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5" aria-hidden="true">
      <circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>
    </svg>
    <div class="app-alert__content">
      <p v-if="title" class="app-alert__title">{{ title }}</p>
      <p class="app-alert__message"><slot /></p>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  variant?: 'info' | 'success' | 'warning' | 'error'
  title?: string
}>(), { variant: 'info' })
</script>

<style scoped>
.app-alert {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  border-radius: 0.5rem;
  padding: 0.875rem 1rem;
  border: 1px solid transparent;
  font-size: 0.9375rem;
}
.app-alert--info { background: var(--color-info-soft); color: #1e3a8a; border-color: #bfdbfe; }
.app-alert--success { background: var(--color-success-soft); color: #14532d; border-color: #bbf7d0; }
.app-alert--warning { background: var(--color-warning-soft); color: #78350f; border-color: #fde68a; }
.app-alert--error { background: var(--color-danger-soft); color: #7f1d1d; border-color: #fecaca; }
.app-alert__title { font-weight: 600; margin-bottom: 0.125rem; }
.app-alert__message { line-height: 1.4; }
.app-alert__content { flex: 1; }
</style>

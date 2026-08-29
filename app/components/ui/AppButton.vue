<template>
  <component
    :is="tag"
    :to="to"
    :href="href"
    :type="tag === 'button' ? type : undefined"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
    :class="['app-btn', `app-btn--${variant}`, `app-btn--${size}`, block && 'w-full', loading && 'is-loading']"
  >
    <span v-if="loading" class="app-btn__spinner" aria-hidden="true" />
    <span class="app-btn__content"><slot /></span>
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { NuxtLink } from '#components'

const props = withDefaults(defineProps<{
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'
  size?: 'sm' | 'md' | 'lg'
  type?: 'button' | 'submit' | 'reset'
  to?: string | object
  href?: string
  loading?: boolean
  disabled?: boolean
  block?: boolean
}>(), {
  variant: 'primary',
  size: 'md',
  type: 'button',
  loading: false,
  disabled: false,
  block: false,
})

const tag = computed(() => {
  if (props.to) return NuxtLink
  if (props.href) return 'a'
  return 'button'
})
</script>

<style scoped>
.app-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border-radius: 0.5rem;
  font-weight: 500;
  line-height: 1;
  border: 1px solid transparent;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease, box-shadow 120ms ease;
  white-space: nowrap;
  user-select: none;
}
.app-btn:disabled, .app-btn.is-loading {
  opacity: 0.6;
  cursor: not-allowed;
}
.app-btn--sm { padding: 0.5rem 0.875rem; font-size: 0.875rem; }
.app-btn--md { padding: 0.625rem 1rem; font-size: 0.9375rem; }
.app-btn--lg { padding: 0.875rem 1.25rem; font-size: 1rem; }

.app-btn--primary {
  background-color: var(--color-primary-700);
  color: #fff;
  box-shadow: 0 1px 0 rgba(0,0,0,0.04);
}
.app-btn--primary:hover:not(:disabled):not(.is-loading) { background-color: var(--color-primary-800); }

.app-btn--accent {
  background-color: var(--color-accent-500);
  color: #fff;
}
.app-btn--accent:hover:not(:disabled):not(.is-loading) { background-color: var(--color-accent-600); }

.app-btn--secondary {
  background-color: #fff;
  border-color: var(--color-border-strong);
  color: var(--color-primary-800);
}
.app-btn--secondary:hover:not(:disabled):not(.is-loading) {
  background-color: var(--color-surface-2);
  border-color: var(--color-primary-300);
}

.app-btn--ghost {
  background-color: transparent;
  color: var(--color-primary-700);
}
.app-btn--ghost:hover:not(:disabled):not(.is-loading) {
  background-color: var(--color-primary-50);
}

.app-btn--danger {
  background-color: var(--color-danger);
  color: #fff;
}
.app-btn--danger:hover:not(:disabled):not(.is-loading) { filter: brightness(0.95); }

.app-btn__spinner {
  width: 1em;
  height: 1em;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 9999px;
  display: inline-block;
  animation: btn-spin 0.6s linear infinite;
}
.app-btn__content { display: inline-flex; align-items: center; gap: 0.5rem; }

@keyframes btn-spin { to { transform: rotate(360deg); } }
</style>

<template>
  <span :class="['status-badge', `status-badge--${tone}`]">
    <span class="status-badge__dot" aria-hidden="true" />
    {{ label }}
  </span>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'accent' | 'primary'
  label: string
}>(), { tone: 'neutral' })
</script>

<style scoped>
.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.25rem 0.625rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  border: 1px solid transparent;
}
.status-badge__dot {
  width: 0.375rem;
  height: 0.375rem;
  border-radius: 9999px;
  background: currentColor;
}
.status-badge--neutral { background: var(--color-surface-2); color: var(--color-primary-700); border-color: var(--color-border); }
.status-badge--info { background: var(--color-info-soft); color: #1e40af; border-color: #bfdbfe; }
.status-badge--success { background: var(--color-success-soft); color: #166534; border-color: #bbf7d0; }
.status-badge--warning { background: var(--color-warning-soft); color: #92400e; border-color: #fde68a; }
.status-badge--danger { background: var(--color-danger-soft); color: #991b1b; border-color: #fecaca; }
.status-badge--accent { background: var(--color-accent-100); color: var(--color-accent-800); border-color: var(--color-accent-200); }
.status-badge--primary { background: var(--color-primary-100); color: var(--color-primary-800); border-color: var(--color-primary-200); }
</style>

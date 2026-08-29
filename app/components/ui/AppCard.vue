<template>
  <div :class="['app-card', tone && `app-card--${tone}`]">
    <div v-if="title || $slots.header" class="app-card__header">
      <div>
        <h3 v-if="title" class="app-card__title">{{ title }}</h3>
        <p v-if="description" class="app-card__description">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="app-card__actions">
        <slot name="actions" />
      </div>
    </div>
    <div class="app-card__body" :class="{ 'app-card__body--padded': padded }">
      <slot />
    </div>
    <div v-if="$slots.footer" class="app-card__footer">
      <slot name="footer" />
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  title?: string
  description?: string
  tone?: 'default' | 'subtle' | 'primary' | 'accent'
  padded?: boolean
}>(), {
  tone: 'default',
  padded: true,
})
</script>

<style scoped>
.app-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 0.75rem;
  box-shadow: 0 1px 2px rgba(15, 34, 53, 0.04);
  overflow: hidden;
}
.app-card--subtle { background: var(--color-surface-2); }
.app-card--primary {
  background: linear-gradient(180deg, var(--color-primary-900) 0%, var(--color-primary-800) 100%);
  border-color: var(--color-primary-800);
  color: #fff;
}
.app-card--primary .app-card__title { color: #fff; }
.app-card--primary .app-card__description { color: rgba(255,255,255,0.75); }
.app-card--accent {
  background: linear-gradient(180deg, var(--color-accent-50) 0%, #fff 100%);
  border-color: var(--color-accent-200);
}
.app-card__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--color-border);
}
.app-card--subtle .app-card__header { border-bottom-color: rgba(15, 34, 53, 0.08); }
.app-card__title {
  font-size: 1.0625rem;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.app-card__description {
  font-size: 0.875rem;
  color: var(--color-primary-500);
  margin-top: 0.25rem;
}
.app-card__actions { display: flex; gap: 0.5rem; flex-shrink: 0; }
.app-card__body--padded { padding: 1.25rem; }
.app-card__footer {
  padding: 1rem 1.25rem;
  border-top: 1px solid var(--border-color, var(--color-border));
  background: var(--color-surface-2);
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}
</style>

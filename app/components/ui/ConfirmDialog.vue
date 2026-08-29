<template>
  <div>
    <p class="confirm-body">{{ body }}</p>
    <div class="confirm-actions">
      <AppButton variant="secondary" @click="$emit('cancel')">{{ cancelLabel }}</AppButton>
      <AppButton :variant="variant" :loading="loading" @click="$emit('confirm')">{{ confirmLabel }}</AppButton>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  body: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'primary' | 'danger' | 'accent'
  loading?: boolean
}>(), {
  confirmLabel: 'Confirm',
  cancelLabel: 'Cancel',
  variant: 'danger',
  loading: false,
})

defineEmits<{ confirm: []; cancel: [] }>()
</script>

<style scoped>
.confirm-body { color: var(--color-primary-700); font-size: 0.9375rem; line-height: 1.5; }
.confirm-actions { display: flex; gap: 0.5rem; justify-content: flex-end; margin-top: 1rem; }
</style>

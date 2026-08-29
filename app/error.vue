<template>
  <NuxtLayout name="default">
    <section class="error-page">
      <h1 class="serif">{{ statusCode }}</h1>
      <p class="error-page__msg">{{ message }}</p>
      <AppButton variant="primary" to="/">Back to home</AppButton>
    </section>
  </NuxtLayout>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ error: { statusCode: number; statusMessage?: string; message?: string } }>()

const statusCode = computed(() => props.error?.statusCode ?? 500)
const message = computed(() => {
  if (statusCode.value === 404) return 'We could not find the page you are looking for.'
  if (statusCode.value === 403) return 'You do not have permission to access this page.'
  if (statusCode.value === 401) return 'Please sign in to continue.'
  return props.error?.statusMessage || props.error?.message || 'Something went wrong.'
})
</script>

<style scoped>
.error-page {
  max-width: 40rem;
  margin: 4rem auto;
  text-align: center;
  padding: 0 1.25rem;
}
.error-page h1 { font-size: 4rem; margin-bottom: 0.75rem; }
.error-page__msg { color: var(--color-primary-500); margin-bottom: 1.5rem; }
</style>

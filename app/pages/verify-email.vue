<template>
  <div>
    <h1 class="auth-title serif">Verifying your email</h1>
    <p class="auth-sub" v-if="state === 'verifying'">Please wait while we confirm your email…</p>
    <AppAlert v-if="state === 'success'" variant="success" title="Email verified">
      Your email is now verified. You may sign in to continue.
    </AppAlert>
    <AppAlert v-if="state === 'error'" variant="error" title="Verification failed">
      {{ errorMessage }}
    </AppAlert>
    <div v-if="state !== 'verifying'" class="mt-6">
      <AppButton variant="primary" to="/login" block>Go to sign in</AppButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { apiFetch } from '~/composables/useApi'

definePageMeta({ layout: 'auth' })
useSeoMeta({ title: 'Verify email' })

const route = useRoute()
const state = ref<'verifying' | 'success' | 'error'>('verifying')
const errorMessage = ref('')

onMounted(async () => {
  const token = String(route.query.token ?? '')
  if (!token) {
    state.value = 'error'
    errorMessage.value = 'Missing verification token.'
    return
  }
  try {
    await apiFetch('/api/auth/verify-email', { method: 'POST', body: { token } })
    state.value = 'success'
  } catch (err: unknown) {
    const e = err as { message?: string }
    state.value = 'error'
    errorMessage.value = e?.message || 'The link is invalid or has expired.'
  }
})
</script>

<style scoped>
.auth-title { font-size: 1.5rem; margin-bottom: 0.25rem; }
.auth-sub { color: var(--color-primary-500); margin-bottom: 1.5rem; font-size: 0.9375rem; }
.mt-6 { margin-top: 1.5rem; }
</style>

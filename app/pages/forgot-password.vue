<template>
  <div>
    <h1 class="auth-title serif">Reset your password</h1>
    <p class="auth-sub">Enter your email and we will send you a link to choose a new password.</p>

    <form v-if="!sent" class="auth-form" @submit.prevent="onSubmit">
      <AppField v-model="email" label="Email" type="email" autocomplete="email" :error="error" required />
      <AppButton type="submit" variant="primary" :loading="submitting" block>Send reset link</AppButton>
    </form>

    <AppAlert v-else variant="success" title="Check your inbox">
      If an account exists for that email, we have sent a password reset link. The link expires in 1 hour.
    </AppAlert>

    <p class="auth-foot">
      <NuxtLink to="/login">Back to sign in</NuxtLink>
    </p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { apiFetch } from '~/composables/useApi'

definePageMeta({ layout: 'auth', middleware: 'guest' })
useSeoMeta({ title: 'Reset password' })

const email = ref('')
const error = ref<string | null>(null)
const submitting = ref(false)
const sent = ref(false)

async function onSubmit() {
  error.value = null
  submitting.value = true
  try {
    await apiFetch('/api/auth/forgot-password', { method: 'POST', body: { email: email.value } })
    sent.value = true
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    error.value = e?.fieldErrors?.email || e?.message || 'Could not send reset link.'
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.auth-title { font-size: 1.5rem; margin-bottom: 0.25rem; }
.auth-sub { color: var(--color-primary-500); margin-bottom: 1.5rem; font-size: 0.9375rem; }
.auth-form { display: flex; flex-direction: column; gap: 1rem; }
.auth-foot { text-align: center; color: var(--color-primary-500); font-size: 0.875rem; margin-top: 1rem; }
</style>

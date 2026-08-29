<template>
  <div>
    <h1 class="auth-title serif">Set a new password</h1>
    <p class="auth-sub">Choose a strong password to secure your account.</p>

    <form v-if="!done" class="auth-form" @submit.prevent="onSubmit">
      <AppField v-model="form.password" label="New password" type="password" autocomplete="new-password" :error="errors.password" required hint="At least 10 characters with uppercase, lowercase, and a number." />
      <AppField v-model="form.confirmPassword" label="Confirm new password" type="password" autocomplete="new-password" :error="errors.confirmPassword" required />
      <p v-if="formError" class="auth-error" role="alert">{{ formError }}</p>
      <AppButton type="submit" variant="primary" :loading="submitting" block>Update password</AppButton>
    </form>

    <AppAlert v-else variant="success" title="Password updated">
      You can now sign in with your new password. <NuxtLink to="/login" style="color: inherit; text-decoration: underline;">Go to sign in</NuxtLink>
    </AppAlert>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiFetch } from '~/composables/useApi'

definePageMeta({ layout: 'auth', middleware: 'guest' })
useSeoMeta({ title: 'Set new password' })

const route = useRoute()
const router = useRouter()

const token = String(route.query.token ?? '')
const form = reactive({ password: '', confirmPassword: '' })
const errors = reactive<Record<string, string | null>>({ password: null, confirmPassword: null })
const formError = ref<string | null>(null)
const submitting = ref(false)
const done = ref(false)

async function onSubmit() {
  errors.password = null
  errors.confirmPassword = null
  formError.value = null
  submitting.value = true
  try {
    await apiFetch('/api/auth/reset-password', {
      method: 'POST',
      body: { token, password: form.password, confirmPassword: form.confirmPassword },
    })
    done.value = true
    setTimeout(() => router.push('/login'), 1200)
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) {
      errors.password = e.fieldErrors.password ?? null
      errors.confirmPassword = e.fieldErrors.confirmPassword ?? null
    }
    if (!errors.password && !errors.confirmPassword) {
      formError.value = e?.message || 'Could not reset password.'
    }
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.auth-title { font-size: 1.5rem; margin-bottom: 0.25rem; }
.auth-sub { color: var(--color-primary-500); margin-bottom: 1.5rem; font-size: 0.9375rem; }
.auth-form { display: flex; flex-direction: column; gap: 1rem; }
.auth-error { color: var(--color-danger); font-size: 0.875rem; }
</style>

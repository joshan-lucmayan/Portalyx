<template>
  <div>
    <h1 class="auth-title serif">Welcome back</h1>
    <p class="auth-sub">Sign in to your Portalyx account.</p>

    <form class="auth-form" @submit.prevent="onSubmit">
      <AppField
        v-model="form.email"
        label="Email"
        type="email"
        autocomplete="email"
        placeholder="you@school.test"
        :error="errors.email || formError"
        required
      />
      <AppField
        v-model="form.password"
        label="Password"
        type="password"
        autocomplete="current-password"
        placeholder="Your password"
        :error="errors.password"
        required
      />

      <div class="auth-meta">
        <NuxtLink to="/forgot-password" class="auth-meta__link">Forgot password?</NuxtLink>
      </div>

      <AppButton type="submit" variant="primary" :loading="submitting" block>Sign in</AppButton>

      <p class="auth-foot">
        New to Portalyx?
        <NuxtLink to="/register">Create an account</NuxtLink>
      </p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiFetch } from '~/composables/useApi'
import { useAuth } from '~/composables/useAuth'

definePageMeta({ layout: 'auth', middleware: 'guest' })
useSeoMeta({ title: 'Sign in' })

const route = useRoute()
const router = useRouter()
const auth = useAuth()

const form = reactive({ email: '', password: '' })
const errors = reactive<Record<string, string | null>>({ email: null, password: null })
const formError = ref<string | null>(null)
const submitting = ref(false)

async function onSubmit() {
  errors.email = null
  errors.password = null
  formError.value = null
  submitting.value = true
  try {
    await apiFetch('/api/auth/login', { method: 'POST', body: { email: form.email, password: form.password } })
    await auth.refresh()
    const redirect = (route.query.redirect as string) || '/dashboard'
    await router.push(redirect)
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; statusCode?: number; message?: string }
    if (e?.fieldErrors) {
      errors.email = e.fieldErrors.email ?? null
      errors.password = e.fieldErrors.password ?? null
    }
    if (e?.statusCode === 429) {
      formError.value = 'Too many sign-in attempts. Please wait a few minutes and try again.'
    } else if (!e?.fieldErrors?.email && !e?.fieldErrors?.password) {
      formError.value = e?.message || 'Sign in failed. Please try again.'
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
.auth-meta { display: flex; justify-content: flex-end; margin-top: -0.25rem; }
.auth-meta__link { font-size: 0.875rem; }
.auth-foot { text-align: center; color: var(--color-primary-500); font-size: 0.875rem; margin-top: 0.5rem; }
</style>

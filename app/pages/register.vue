<template>
  <div>
    <h1 class="auth-title serif">Create your account</h1>
    <p class="auth-sub">Register as a prospective student. The school office will review your application.</p>

    <form class="auth-form" @submit.prevent="onSubmit">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <AppField v-model="form.firstName" label="First name" autocomplete="given-name" :error="errors.firstName" required />
        <AppField v-model="form.middleName" label="Middle name (optional)" autocomplete="additional-name" :error="errors.middleName" />
      </div>
      <AppField v-model="form.lastName" label="Last name" autocomplete="family-name" :error="errors.lastName" required />
      <AppField v-model="form.email" label="Email" type="email" autocomplete="email" :error="errors.email" required />

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <AppField v-model="form.dateOfBirth" label="Date of birth" type="date" autocomplete="bday" :error="errors.dateOfBirth" />
        <AppField v-model="form.contactNumber" label="Contact number" autocomplete="tel" :error="errors.contactNumber" placeholder="e.g. 0917 123 4567" />
      </div>
      <AppField v-model="form.address" label="Home address" :error="errors.address" placeholder="Street, city, province" />

      <AppSelect
        v-model="form.intendedGradeLevelId"
        label="Intended grade level (optional)"
        :options="gradeLevelOptions"
        placeholder="Select grade level"
        :error="errors.intendedGradeLevelId"
      />

      <AppField v-model="form.password" label="Password" type="password" autocomplete="new-password" :error="errors.password" required hint="At least 10 characters with uppercase, lowercase, and a number." />
      <AppField v-model="form.confirmPassword" label="Confirm password" type="password" autocomplete="new-password" :error="errors.confirmPassword" required />

      <label class="terms">
        <input type="checkbox" v-model="acceptTerms" />
        <span>I confirm the information above is accurate and consent to the school processing my application.</span>
      </label>
      <p v-if="errors.acceptTerms" class="auth-error">{{ errors.acceptTerms }}</p>

      <p v-if="formError" class="auth-error" role="alert">{{ formError }}</p>

      <AppButton type="submit" variant="primary" :loading="submitting" block>Create account</AppButton>

      <p class="auth-foot">
        Already have an account?
        <NuxtLink to="/login">Sign in</NuxtLink>
      </p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue'
import { apiFetch } from '~/composables/useApi'
import { useAuth } from '~/composables/useAuth'
import { useRouter } from 'vue-router'

definePageMeta({ layout: 'auth', middleware: 'guest' })
useSeoMeta({ title: 'Create account' })

const router = useRouter()
const auth = useAuth()

interface GradeLevel { id: string; name: string }

const form = reactive({
  firstName: '',
  middleName: '',
  lastName: '',
  email: '',
  dateOfBirth: '',
  contactNumber: '',
  address: '',
  intendedGradeLevelId: '',
  password: '',
  confirmPassword: '',
})
const acceptTerms = ref(false)
const errors = reactive<Record<string, string | null>>({})
const formError = ref<string | null>(null)
const submitting = ref(false)
const gradeLevelOptions = ref<{ value: string; label: string }[]>([])

onMounted(async () => {
  try {
    const list = await apiFetch<GradeLevel[]>('/api/academic/grade-levels')
    gradeLevelOptions.value = list.map((g) => ({ value: g.id, label: g.name }))
  } catch {
    gradeLevelOptions.value = []
  }
})

function clearErrors() {
  for (const k of Object.keys(errors)) errors[k] = null
}

async function onSubmit() {
  clearErrors()
  formError.value = null
  submitting.value = true
  try {
    await apiFetch('/api/auth/register', {
      method: 'POST',
      body: {
        firstName: form.firstName,
        middleName: form.middleName || null,
        lastName: form.lastName,
        email: form.email,
        dateOfBirth: form.dateOfBirth || null,
        contactNumber: form.contactNumber || null,
        address: form.address || null,
        intendedGradeLevelId: form.intendedGradeLevelId || null,
        password: form.password,
        confirmPassword: form.confirmPassword,
        acceptTerms: acceptTerms.value,
      },
    })
    await auth.refresh()
    await router.push('/register-success')
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) {
      for (const [k, v] of Object.entries(e.fieldErrors)) {
        (errors as Record<string, string | null>)[k] = v
      }
    }
    if (!Object.values(errors).some(Boolean)) {
      formError.value = e?.message || 'Could not create account. Please try again.'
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
.auth-foot { text-align: center; color: var(--color-primary-500); font-size: 0.875rem; margin-top: 0.5rem; }
.terms { display: flex; align-items: flex-start; gap: 0.5rem; font-size: 0.875rem; color: var(--color-primary-700); }
.terms input { margin-top: 0.2rem; }
.auth-error { color: var(--color-danger); font-size: 0.875rem; }
</style>

<template>
  <div>
    <PageHeader title="Change password" description="Use a strong password you have not used elsewhere." />

    <AppCard>
      <form class="form" @submit.prevent="onSubmit">
        <AppField
          v-model="form.currentPassword"
          label="Current password"
          type="password"
          autocomplete="current-password"
          :error="errors.currentPassword"
          required
        />
        <AppField
          v-model="form.newPassword"
          label="New password"
          type="password"
          autocomplete="new-password"
          :error="errors.newPassword"
          required
          hint="At least 10 characters with uppercase, lowercase, and a number."
        />
        <AppField
          v-model="form.confirmNewPassword"
          label="Confirm new password"
          type="password"
          autocomplete="new-password"
          :error="errors.confirmNewPassword"
          required
        />

        <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
        <AppAlert v-if="success" variant="success" title="Password updated">
          Your other sessions have been signed out for security.
        </AppAlert>

        <div class="form-actions">
          <AppButton type="submit" variant="primary" :loading="submitting">Update password</AppButton>
        </div>
      </form>
    </AppCard>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { apiFetch } from '~/composables/useApi'
import { useAuth } from '~/composables/useAuth'

definePageMeta({ layout: 'app', middleware: 'auth' })
useSeoMeta({ title: 'Change password' })

const auth = useAuth()
const form = reactive({ currentPassword: '', newPassword: '', confirmNewPassword: '' })
const errors = reactive<Record<string, string | null>>({ currentPassword: null, newPassword: null, confirmNewPassword: null })
const formError = ref<string | null>(null)
const success = ref(false)
const submitting = ref(false)

async function onSubmit() {
  errors.currentPassword = null
  errors.newPassword = null
  errors.confirmNewPassword = null
  formError.value = null
  success.value = false
  submitting.value = true
  try {
    await apiFetch('/api/auth/password', {
      method: 'PUT',
      body: form,
    })
    success.value = true
    form.currentPassword = ''
    form.newPassword = ''
    form.confirmNewPassword = ''
    await auth.refresh()
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) {
      errors.currentPassword = e.fieldErrors.currentPassword ?? null
      errors.newPassword = e.fieldErrors.newPassword ?? null
      errors.confirmNewPassword = e.fieldErrors.confirmNewPassword ?? null
    }
    if (!errors.currentPassword && !errors.newPassword && !errors.confirmNewPassword) {
      formError.value = e?.message || 'Could not change password.'
    }
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.form { display: flex; flex-direction: column; gap: 1rem; max-width: 30rem; }
.form-actions { display: flex; gap: 0.5rem; justify-content: flex-end; margin-top: 0.5rem; }
</style>

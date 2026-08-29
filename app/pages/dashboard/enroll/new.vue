<template>
  <div>
    <div class="back-link"><NuxtLink to="/dashboard/enroll">← Back to registration</NuxtLink></div>
    <PageHeader title="Submit a registration application" description="Choose the academic year and intended grade level. The school office will review your application." />

    <AppCard>
      <form class="form" @submit.prevent="onSubmit">
        <AppSelect
          v-model="form.academicYearId"
          label="Academic year"
          :options="yearOptions"
          placeholder="Select year"
          :error="errors.academicYearId"
          required
        />
        <AppSelect
          v-model="form.intendedGradeLevelId"
          label="Intended grade level"
          :options="gradeLevelOptions"
          placeholder="Select grade"
          :error="errors.intendedGradeLevelId"
        />
        <p class="info">
          Your personal information (name, email, date of birth, contact, address) was collected during sign-up.
          If you need to update it, contact the school office.
        </p>
        <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
        <div class="actions">
          <AppButton variant="secondary" to="/dashboard/enroll">Cancel</AppButton>
          <AppButton variant="primary" :loading="submitting" @click="onSubmit">Submit application</AppButton>
        </div>
      </form>
    </AppCard>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { apiFetch } from '~/composables/useApi'

definePageMeta({ layout: 'app', middleware: 'auth' })
useSeoMeta({ title: 'New application' })

const router = useRouter()
const form = reactive({ academicYearId: '', intendedGradeLevelId: '' })
const errors = reactive<Record<string, string | null>>({ academicYearId: null, intendedGradeLevelId: null })
const formError = ref<string | null>(null)
const submitting = ref(false)
const yearOptions = ref<{ value: string; label: string }[]>([])
const gradeLevelOptions = ref<{ value: string; label: string }[]>([])

onMounted(async () => {
  try {
    const [years, grades] = await Promise.all([
      apiFetch<{ id: string; name: string }[]>('/api/academic/years'),
      apiFetch<{ id: string; name: string }[]>('/api/academic/grade-levels'),
    ])
    yearOptions.value = years.map((y) => ({ value: y.id, label: y.name }))
    gradeLevelOptions.value = grades.map((g) => ({ value: g.id, label: g.name }))
  } catch (err: unknown) {
    const e = err as { message?: string }
    formError.value = e?.message || 'Could not load options.'
  }
})

async function onSubmit() {
  errors.academicYearId = null
  errors.intendedGradeLevelId = null
  formError.value = null
  if (!form.academicYearId) {
    errors.academicYearId = 'Select an academic year'
    return
  }
  submitting.value = true
  try {
    await apiFetch('/api/registrations', {
      method: 'POST',
      body: {
        academicYearId: form.academicYearId,
        intendedGradeLevelId: form.intendedGradeLevelId || null,
      },
    })
    await router.push('/dashboard/enroll')
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) {
      errors.academicYearId = e.fieldErrors.academicYearId ?? null
      errors.intendedGradeLevelId = e.fieldErrors.intendedGradeLevelId ?? null
    }
    if (!errors.academicYearId && !errors.intendedGradeLevelId) {
      formError.value = e?.message || 'Could not submit application.'
    }
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.back-link { margin-bottom: 0.5rem; font-size: 0.875rem; }
.back-link a { color: var(--color-primary-700); }
.form { display: flex; flex-direction: column; gap: 1rem; max-width: 36rem; }
.info { font-size: 0.875rem; color: var(--color-primary-500); }
.actions { display: flex; gap: 0.5rem; justify-content: flex-end; }
</style>

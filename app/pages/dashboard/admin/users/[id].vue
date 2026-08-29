<template>
  <div>
    <div class="back-link"><NuxtLink to="/dashboard/admin/users">← All users</NuxtLink></div>

    <div v-if="pending" class="loading-block">Loading…</div>
    <template v-else-if="user">
      <PageHeader :title="`${user.firstName} ${user.lastName}`" :description="user.email">
        <template #actions>
          <StatusBadge :tone="statusMeta(user.status).tone" :label="statusMeta(user.status).label" />
        </template>
      </PageHeader>

      <div class="user-grid">
        <AppCard title="Account">
          <dl class="defs">
            <div><dt>Email</dt><dd>{{ user.email }}</dd></div>
            <div><dt>Name</dt><dd>{{ user.firstName }} {{ user.middleName ?? '' }} {{ user.lastName }}</dd></div>
            <div><dt>Email verified</dt><dd>{{ user.emailVerified ? 'Yes' : 'No' }}</dd></div>
            <div><dt>Created</dt><dd>{{ formatDate(user.createdAt) }}</dd></div>
            <div><dt>Last login</dt><dd>{{ user.lastLoginAt ? formatDate(user.lastLoginAt) : '—' }}</dd></div>
          </dl>
        </AppCard>

        <AppCard title="Edit user" description="Update account details, status, and roles.">
          <form class="form" @submit.prevent="onSubmit">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <AppField v-model="form.firstName" label="First name" :error="errors.firstName" required />
              <AppField v-model="form.lastName" label="Last name" :error="errors.lastName" required />
            </div>
            <AppField v-model="form.middleName" label="Middle name" />
            <AppSelect v-model="form.status" label="Status" :options="statusOptions" />
            <div class="roles-group">
              <label class="role-check">
                <input type="checkbox" :checked="form.roles.includes('student')" @change="toggleRole('student', ($event.target as HTMLInputElement).checked)" />
                <span>Student</span>
              </label>
              <label class="role-check">
                <input type="checkbox" :checked="form.roles.includes('teacher')" @change="toggleRole('teacher', ($event.target as HTMLInputElement).checked)" />
                <span>Teacher</span>
              </label>
              <label class="role-check">
                <input type="checkbox" :checked="form.roles.includes('registrar')" @change="toggleRole('registrar', ($event.target as HTMLInputElement).checked)" />
                <span>Registrar</span>
              </label>
              <label class="role-check">
                <input type="checkbox" :checked="form.roles.includes('admin')" @change="toggleRole('admin', ($event.target as HTMLInputElement).checked)" />
                <span>Administrator</span>
              </label>
            </div>
            <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
            <AppAlert v-if="saved" variant="success" title="Saved">User updated.</AppAlert>
            <div class="form-actions">
              <AppButton variant="primary" :loading="submitting" type="submit">Save changes</AppButton>
            </div>
          </form>
        </AppCard>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'
import { statusMeta } from '~/utils/status'

definePageMeta({ layout: 'app', middleware: ['auth', 'admin-only'] })
useSeoMeta({ title: 'Manage user' })

const route = useRoute()
const id = computed(() => String(route.params.id))

interface UserDetail {
  id: string
  email: string
  firstName: string
  middleName: string | null
  lastName: string
  status: string
  emailVerified: boolean
  createdAt: string
  lastLoginAt: string | null
  roles: string[]
}

const { data: user, pending, refresh } = await useAsyncData<UserDetail | null>(`admin-user-${id.value}`, () =>
  apiFetch<UserDetail>(`/api/admin/users/${id.value}`),
)

const statusOptions = [
  { value: 'active', label: 'Active' },
  { value: 'pending_verification', label: 'Pending verification' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'deactivated', label: 'Deactivated' },
]

const form = reactive({ firstName: '', middleName: '', lastName: '', status: 'active', roles: [] as string[] })
const errors = reactive<Record<string, string | null>>({ firstName: null, lastName: null })
const formError = ref<string | null>(null)
const saved = ref(false)
const submitting = ref(false)

function hydrate() {
  if (!user.value) return
  form.firstName = user.value.firstName
  form.middleName = user.value.middleName ?? ''
  form.lastName = user.value.lastName
  form.status = user.value.status
  form.roles = [...user.value.roles]
  errors.firstName = null
  errors.lastName = null
  formError.value = null
  saved.value = false
}
hydrate()
watch(() => user.value, hydrate)

function toggleRole(role: string, checked: boolean) {
  if (checked) {
    if (!form.roles.includes(role)) form.roles.push(role)
  } else {
    form.roles = form.roles.filter((r) => r !== role)
  }
}

async function onSubmit() {
  errors.firstName = null
  errors.lastName = null
  formError.value = null
  saved.value = false
  submitting.value = true
  try {
    await apiFetch(`/api/admin/users/${id.value}`, {
      method: 'PATCH',
      body: {
        firstName: form.firstName,
        middleName: form.middleName || null,
        lastName: form.lastName,
        status: form.status,
        roles: form.roles,
      },
    })
    saved.value = true
    await refresh()
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) {
      errors.firstName = e.fieldErrors.firstName ?? null
      errors.lastName = e.fieldErrors.lastName ?? null
    }
    if (!errors.firstName && !errors.lastName) formError.value = e?.message || 'Could not update the user.'
  } finally {
    submitting.value = false
  }
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}
</script>

<style scoped>
.back-link { margin-bottom: 0.5rem; font-size: 0.875rem; }
.back-link a { color: var(--color-primary-700); }
.user-grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
@media (min-width: 1024px) { .user-grid { grid-template-columns: 1fr 1fr; } }
.defs { display: flex; flex-direction: column; gap: 0.625rem; }
.defs > div { display: flex; justify-content: space-between; gap: 1rem; padding-bottom: 0.5rem; border-bottom: 1px dashed var(--color-border); }
.defs > div:last-child { border-bottom: 0; padding-bottom: 0; }
.defs dt { color: var(--color-primary-500); }
.defs dd { color: var(--color-primary-900); font-weight: 500; text-align: right; }
.form { display: flex; flex-direction: column; gap: 1rem; }
.roles-group { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.5rem; }
@media (min-width: 640px) { .roles-group { grid-template-columns: repeat(4, 1fr); } }
.role-check { display: flex; align-items: center; gap: 0.5rem; font-size: 0.9375rem; color: var(--color-primary-800); }
.form-actions { display: flex; justify-content: flex-end; }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

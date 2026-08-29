<template>
  <div>
    <PageHeader title="Profile" description="Your account information." />

    <AppCard v-if="overview" title="Personal information">
      <dl class="defs">
        <div><dt>Full name</dt><dd>{{ overview.user.fullName }}</dd></div>
        <div><dt>Email</dt><dd>{{ overview.user.email }}</dd></div>
        <div><dt>Roles</dt><dd>
          <span v-for="r in overview.user.roles" :key="r" class="role-pill">{{ roleLabel(r) }}</span>
        </dd></div>
        <div v-if="overview.profile.type === 'student'">
          <dt>Student number</dt>
          <dd>{{ overview.profile.studentNumber || 'To be assigned' }}</dd>
        </div>
        <div v-if="overview.profile.type === 'student' && overview.profile.dateOfBirth">
          <dt>Date of birth</dt>
          <dd>{{ formatDate(overview.profile.dateOfBirth) }}</dd>
        </div>
        <div v-if="overview.profile.type === 'student' && overview.profile.contactNumber">
          <dt>Contact</dt>
          <dd>{{ overview.profile.contactNumber }}</dd>
        </div>
        <div v-if="overview.profile.type === 'student' && overview.profile.address">
          <dt>Address</dt>
          <dd>{{ overview.profile.address }}</dd>
        </div>
      </dl>
    </AppCard>

    <AppAlert v-else variant="info" title="Editable profile coming soon">
      The student self-service profile editor will be enabled with the registration module.
    </AppAlert>
  </div>
</template>

<script setup lang="ts">
import { useAsyncData } from '#app'
import { roleLabel } from '~/utils/status'
import { apiFetch } from '~/composables/useApi'
import type { RoleKey } from '#shared/types/auth'

definePageMeta({ layout: 'app', middleware: 'auth' })
useSeoMeta({ title: 'Profile' })

interface Overview {
  user: { fullName: string; email: string; roles: RoleKey[] }
  profile: { type: string; studentNumber: string | null; dateOfBirth: string | null; contactNumber: string | null; address: string | null }
}

const { data: overview } = await useAsyncData<Overview>('me-overview-profile', () => apiFetch<Overview>('/api/me/overview'))

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}
</script>

<style scoped>
.defs { display: flex; flex-direction: column; gap: 0.75rem; }
.defs > div { display: flex; justify-content: space-between; gap: 1rem; padding-bottom: 0.625rem; border-bottom: 1px dashed var(--color-border); }
.defs > div:last-child { border-bottom: 0; padding-bottom: 0; }
.defs dt { color: var(--color-primary-500); }
.defs dd { color: var(--color-primary-900); font-weight: 500; text-align: right; }
.role-pill { display: inline-flex; padding: 0.125rem 0.5rem; background: var(--color-primary-50); color: var(--color-primary-800); border-radius: 9999px; font-size: 0.75rem; margin-right: 0.25rem; }
</style>

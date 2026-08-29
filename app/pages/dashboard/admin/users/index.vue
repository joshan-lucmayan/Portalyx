<template>
  <div>
    <PageHeader title="Users" description="Manage user accounts and roles." />

    <div class="filters">
      <AppField v-model="filterSearch" label="Search" placeholder="Name or email" />
      <AppSelect v-model="filterRole" label="Role" :options="roleOptions" placeholder="All roles" />
      <AppSelect v-model="filterStatus" label="Status" :options="statusOptions" placeholder="All statuses" />
    </div>

    <div v-if="pending" class="loading-block">Loading…</div>
    <DataTable v-else :columns="columns" :rows="filteredRows" :row-key="'id'">
      <template #cell-user="{ row }">
        <NuxtLink :to="`/dashboard/admin/users/${(row as UserRow).id}`">
          <span class="user-name">{{ (row as UserRow).firstName }} {{ (row as UserRow).lastName }}</span>
          <span class="user-email">{{ (row as UserRow).email }}</span>
        </NuxtLink>
      </template>
      <template #cell-roles="{ row }">
        <span v-for="r in (row as UserRow).roles" :key="r" class="role-pill">{{ roleLabel(r as RoleKey) }}</span>
      </template>
      <template #cell-status="{ value }">
        <StatusBadge :tone="statusMeta(value as string).tone" :label="statusMeta(value as string).label" />
      </template>
      <template #actions="{ row }">
        <AppButton size="sm" variant="secondary" :to="`/dashboard/admin/users/${(row as UserRow).id}`">Manage</AppButton>
      </template>
      <template #empty>
        <EmptyState title="No users found" description="Adjust the filters to see more users." />
      </template>
    </DataTable>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'
import { roleLabel, statusMeta } from '~/utils/status'
import type { RoleKey } from '#shared/types/auth'
import DataTable, { type DataTableColumn } from '~/components/ui/DataTable.vue'

definePageMeta({ layout: 'app', middleware: ['auth', 'admin-only'] })
useSeoMeta({ title: 'Users' })

interface UserRow {
  id: string
  email: string
  firstName: string
  lastName: string
  status: string
  roles: string[]
  createdAt: string
}

const columns: DataTableColumn[] = [
  { key: 'user', label: 'User' },
  { key: 'roles', label: 'Roles' },
  { key: 'status', label: 'Status' },
]

const filterSearch = ref('')
const filterRole = ref('')
const filterStatus = ref('')
const roleOptions = [
  { value: 'student', label: 'Students' },
  { value: 'teacher', label: 'Teachers' },
  { value: 'registrar', label: 'Registrars' },
  { value: 'admin', label: 'Administrators' },
]
const statusOptions = [
  { value: 'active', label: 'Active' },
  { value: 'pending_verification', label: 'Pending verification' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'deactivated', label: 'Deactivated' },
]

const { data, pending, refresh } = await useAsyncData<UserRow[]>('admin-users', () =>
  apiFetch<UserRow[]>('/api/admin/users'),
)
const rows = computed(() => data.value ?? [])

const filteredRows = computed(() => rows.value.filter((r) => {
  if (filterRole.value && !r.roles.includes(filterRole.value)) return false
  if (filterStatus.value && r.status !== filterStatus.value) return false
  if (filterSearch.value) {
    const t = filterSearch.value.toLowerCase()
    if (!`${r.firstName} ${r.lastName} ${r.email}`.toLowerCase().includes(t)) return false
  }
  return true
}))

watch([filterSearch, filterRole, filterStatus], () => refresh())
</script>

<style scoped>
.filters { display: grid; grid-template-columns: 1fr; gap: 0.75rem; margin-bottom: 1rem; max-width: 60rem; }
@media (min-width: 768px) { .filters { grid-template-columns: 2fr 1fr 1fr; } }
.user-name { display: block; font-weight: 500; color: var(--color-primary-900); }
.user-email { display: block; font-size: 0.8125rem; color: var(--color-primary-500); }
.role-pill { display: inline-flex; padding: 0.125rem 0.5rem; background: var(--color-primary-50); color: var(--color-primary-800); border-radius: 9999px; font-size: 0.75rem; margin-right: 0.25rem; }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

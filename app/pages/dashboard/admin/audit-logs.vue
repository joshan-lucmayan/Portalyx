<template>
  <div>
    <PageHeader title="Audit log" description="A chronological record of sensitive actions across the system." />

    <div class="filters">
      <AppField v-model="filterSearch" label="Search" placeholder="Action, actor, or resource" />
      <AppSelect v-model="filterResource" label="Resource" :options="resourceOptions" placeholder="All resources" />
    </div>

    <div v-if="pending" class="loading-block">Loading…</div>
    <DataTable v-else :columns="columns" :rows="filteredRows" :row-key="'id'">
      <template #cell-createdAt="{ value }">{{ formatDateTime(value as string) }}</template>
      <template #cell-metadata="{ value }">
        <span v-if="value" class="meta-json">{{ summarize(value as Record<string, unknown>) }}</span>
        <span v-else class="muted">—</span>
      </template>
      <template #empty>
        <EmptyState title="No audit entries" description="Actions that are audited will appear here." />
      </template>
    </DataTable>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'
import DataTable, { type DataTableColumn } from '~/components/ui/DataTable.vue'

definePageMeta({ layout: 'app', middleware: ['auth', 'admin-only'] })
useSeoMeta({ title: 'Audit log' })

interface AuditRow {
  id: string
  actorName: string | null
  action: string
  resourceType: string | null
  resourceId: string | null
  metadata: Record<string, unknown> | null
  ip: string | null
  createdAt: string
}

const columns: DataTableColumn[] = [
  { key: 'createdAt', label: 'When' },
  { key: 'actorName', label: 'Actor' },
  { key: 'action', label: 'Action' },
  { key: 'resourceType', label: 'Resource' },
  { key: 'metadata', label: 'Details' },
]

const filterSearch = ref('')
const filterResource = ref('')
const resourceOptions = [
  { value: 'registration_application', label: 'Registration' },
  { value: 'enrollment', label: 'Enrollment' },
  { value: 'grade_sheet', label: 'Grade sheet' },
  { value: 'user', label: 'User' },
  { value: 'academic_year', label: 'Academic year' },
  { value: 'grade_level', label: 'Grade level' },
  { value: 'section', label: 'Section' },
  { value: 'subject', label: 'Subject' },
  { value: 'program', label: 'Program' },
  { value: 'teacher_assignment', label: 'Teacher assignment' },
  { value: 'announcement', label: 'Announcement' },
  { value: 'grade_component', label: 'Grade component' },
]

const { data, pending, refresh } = await useAsyncData<AuditRow[]>('audit-logs', () =>
  apiFetch<AuditRow[]>('/api/admin/audit-logs'),
)
const rows = computed(() => data.value ?? [])

const filteredRows = computed(() => rows.value.filter((r) => {
  if (filterResource.value && r.resourceType !== filterResource.value) return false
  if (filterSearch.value) {
    const t = filterSearch.value.toLowerCase()
    const hay = `${r.action} ${r.actorName ?? ''} ${r.resourceType ?? ''} ${r.resourceId ?? ''}`.toLowerCase()
    if (!hay.includes(t)) return false
  }
  return true
}))

watch([filterSearch, filterResource], () => refresh())

function summarize(meta: Record<string, unknown>): string {
  try {
    const entries = Object.entries(meta)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
    return entries.join(', ').slice(0, 140)
  } catch {
    return ''
  }
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })
}
</script>

<style scoped>
.filters { display: grid; grid-template-columns: 1fr; gap: 0.75rem; margin-bottom: 1rem; max-width: 60rem; }
@media (min-width: 768px) { .filters { grid-template-columns: 2fr 1fr; } }
.meta-json { font-size: 0.8125rem; color: var(--color-primary-600); font-family: ui-monospace, monospace; }
.muted { color: var(--color-primary-500); }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

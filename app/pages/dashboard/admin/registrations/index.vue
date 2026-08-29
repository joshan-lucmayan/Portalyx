<template>
  <div>
    <PageHeader title="Registration applications" description="Review and decide on student registration applications." />

    <div class="stat-row">
      <div class="stat">
        <p class="stat__label">Open</p>
        <p class="stat__value">{{ (counts.submitted ?? 0) + (counts.under_review ?? 0) + (counts.needs_information ?? 0) }}</p>
      </div>
      <div class="stat">
        <p class="stat__label">Approved</p>
        <p class="stat__value">{{ counts.approved ?? 0 }}</p>
      </div>
      <div class="stat">
        <p class="stat__label">Rejected</p>
        <p class="stat__value">{{ counts.rejected ?? 0 }}</p>
      </div>
      <div class="stat">
        <p class="stat__label">Withdrawn</p>
        <p class="stat__value">{{ counts.withdrawn ?? 0 }}</p>
      </div>
    </div>

    <div class="filters">
      <AppSelect v-model="filterStatus" label="Status" :options="statusOptions" placeholder="All" />
      <AppSelect v-model="filterYear" label="Academic year" :options="yearOptions" placeholder="All years" />
      <AppField v-model="filterSearch" label="Search" placeholder="Name or email" />
    </div>

    <div v-if="pending" class="loading-block">Loading…</div>
    <DataTable v-else :columns="columns" :rows="filteredRows" :row-key="'id'">
      <template #cell-applicant="{ row }">
        <NuxtLink :to="`/dashboard/admin/registrations/${(row as ApplicationRow).id}`">
          <span class="applicant-name">{{ (row as ApplicationRow).applicantName }}</span>
          <span class="applicant-email">{{ (row as ApplicationRow).applicantEmail }}</span>
        </NuxtLink>
      </template>
      <template #cell-status="{ value }">
        <StatusBadge :tone="statusMeta(value as string).tone" :label="statusMeta(value as string).label" />
      </template>
      <template #cell-submittedAt="{ value }">
        {{ value ? formatDate(value as string) : '—' }}
      </template>
      <template #actions="{ row }">
        <AppButton size="sm" variant="secondary" :to="`/dashboard/admin/registrations/${(row as ApplicationRow).id}`">Review</AppButton>
      </template>
      <template #empty>
        <EmptyState title="No applications found" description="Adjust the filters, or wait for new submissions." />
      </template>
    </DataTable>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'
import { statusMeta } from '~/utils/status'
import DataTable, { type DataTableColumn } from '~/components/ui/DataTable.vue'

definePageMeta({ layout: 'app', middleware: ['auth', 'staff-only'] })
useSeoMeta({ title: 'Registration applications' })

interface ApplicationRow {
  id: string
  applicantName: string
  applicantEmail: string
  userId: string
  academicYearId: string
  academicYearName: string | null
  intendedGradeLevelId: string | null
  intendedGradeLevelName: string | null
  status: string
  submittedAt: string | null
  reviewedAt: string | null
  createdAt: string
}

interface CountMap { submitted?: number; under_review?: number; needs_information?: number; approved?: number; rejected?: number; withdrawn?: number }

const columns: DataTableColumn[] = [
  { key: 'applicant', label: 'Applicant' },
  { key: 'academicYearName', label: 'Year' },
  { key: 'intendedGradeLevelName', label: 'Grade' },
  { key: 'status', label: 'Status' },
  { key: 'submittedAt', label: 'Submitted' },
]

const filterStatus = ref('open')
const filterYear = ref('')
const filterSearch = ref('')
const yearOptions = ref<{ value: string; label: string }[]>([])

const statusOptions = [
  { value: 'open', label: 'Open (needs review)' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under review' },
  { value: 'needs_information', label: 'Needs information' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
  { value: 'all', label: 'All' },
]

const { data, pending, refresh } = await useAsyncData<ApplicationRow[]>('registrations-list', () =>
  apiFetch<ApplicationRow[]>('/api/registrations'),
)
const rows = computed(() => data.value ?? [])

const filteredRows = computed(() => rows.value.filter((r) => {
  if (filterStatus.value === 'open') {
    if (!['submitted', 'under_review', 'needs_information'].includes(r.status)) return false
  } else if (filterStatus.value !== 'all' && r.status !== filterStatus.value) {
    return false
  }
  if (filterYear.value && r.academicYearId !== filterYear.value) return false
  if (filterSearch.value) {
    const t = filterSearch.value.toLowerCase()
    if (!r.applicantName.toLowerCase().includes(t) && !r.applicantEmail.toLowerCase().includes(t)) return false
  }
  return true
}))

const { data: countsData, refresh: refreshCounts } = await useAsyncData<CountMap>('registrations-counts', () =>
  apiFetch<CountMap>('/api/registrations/stats'),
)
const counts = computed(() => countsData.value ?? {})

onMounted(async () => {
  try {
    const years = await apiFetch<{ id: string; name: string }[]>('/api/academic/years')
    yearOptions.value = years.map((y) => ({ value: y.id, label: y.name }))
  } catch {
    yearOptions.value = []
  }
})

watch([filterStatus, filterYear, filterSearch], () => {
  refresh()
  refreshCounts()
})

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}
</script>

<style scoped>
.stat-row { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.75rem; margin-bottom: 1.5rem; }
@media (min-width: 640px) { .stat-row { grid-template-columns: repeat(4, 1fr); } }
.stat { background: #fff; border: 1px solid var(--color-border); border-radius: 0.625rem; padding: 0.875rem 1rem; }
.stat__label { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--color-primary-500); margin-bottom: 0.25rem; }
.stat__value { font-size: 1.5rem; font-weight: 600; color: var(--color-primary-950); }
.filters { display: grid; grid-template-columns: 1fr; gap: 0.75rem; margin-bottom: 1rem; max-width: 60rem; }
@media (min-width: 768px) { .filters { grid-template-columns: 1fr 1fr 2fr; } }
.applicant-name { display: block; font-weight: 500; color: var(--color-primary-900); }
.applicant-email { display: block; font-size: 0.8125rem; color: var(--color-primary-500); }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

<template>
  <div>
    <PageHeader title="Enrollments" description="Process student enrollments and manage historical records.">
      <template #actions>
        <AppButton variant="primary" @click="openCreate">New enrollment</AppButton>
      </template>
    </PageHeader>

    <div class="stat-row">
      <div class="stat">
        <p class="stat__label">Open</p>
        <p class="stat__value">{{ (counts.pending ?? 0) + (counts.under_review ?? 0) + (counts.approved ?? 0) }}</p>
      </div>
      <div class="stat">
        <p class="stat__label">Enrolled</p>
        <p class="stat__value">{{ counts.enrolled ?? 0 }}</p>
      </div>
      <div class="stat">
        <p class="stat__label">Completed</p>
        <p class="stat__value">{{ counts.completed ?? 0 }}</p>
      </div>
      <div class="stat">
        <p class="stat__label">Rejected / Cancelled</p>
        <p class="stat__value">{{ (counts.rejected ?? 0) + (counts.cancelled ?? 0) }}</p>
      </div>
    </div>

    <div class="filters">
      <AppSelect v-model="filterStatus" label="Status" :options="statusOptions" placeholder="All" />
      <AppSelect v-model="filterYear" label="Academic year" :options="yearOptions" placeholder="All years" />
      <AppField v-model="filterSearch" label="Search" placeholder="Name, email, or student number" />
    </div>

    <div v-if="pending" class="loading-block">Loading…</div>
    <DataTable v-else :columns="columns" :rows="filteredRows" :row-key="'id'">
      <template #cell-student="{ row }">
        <NuxtLink :to="`/dashboard/admin/enrollments/${(row as EnrollmentRow).id}`">
          <span class="student-name">{{ (row as EnrollmentRow).studentName }}</span>
          <span class="student-meta">{{ (row as EnrollmentRow).studentNumber || (row as EnrollmentRow).studentEmail }}</span>
        </NuxtLink>
      </template>
      <template #cell-status="{ value }">
        <StatusBadge :tone="statusMeta(value as string).tone" :label="statusMeta(value as string).label" />
      </template>
      <template #actions="{ row }">
        <AppButton size="sm" variant="secondary" :to="`/dashboard/admin/enrollments/${(row as EnrollmentRow).id}`">Manage</AppButton>
      </template>
      <template #empty>
        <EmptyState title="No enrollments found" description="Create an enrollment from an approved application, or adjust the filters." />
      </template>
    </DataTable>

    <AppModal :open="createOpen" title="New enrollment" @update:open="createOpen = $event">
      <form class="form" @submit.prevent="onCreate">
        <AppSelect
          v-model="form.applicationId"
          label="Approved application"
          :options="approvedOptions"
          placeholder="Select an approved applicant"
          :error="errors.applicationId"
          required
        />
        <AppSelect
          v-model="form.sectionId"
          label="Section (optional)"
          :options="sectionOptions"
          placeholder="Assign later"
          :error="errors.sectionId"
        />
        <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="createOpen = false">Cancel</AppButton>
        <AppButton variant="primary" :loading="creating" @click="onCreate">Create enrollment</AppButton>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'
import { statusMeta } from '~/utils/status'
import DataTable, { type DataTableColumn } from '~/components/ui/DataTable.vue'

definePageMeta({ layout: 'app', middleware: ['auth', 'staff-only'] })
useSeoMeta({ title: 'Enrollments' })

const router = useRouter()

interface EnrollmentRow {
  id: string
  studentName: string
  studentEmail: string
  studentNumber: string | null
  academicYearId: string
  academicYearName: string | null
  gradeLevelId: string
  gradeLevelName: string | null
  sectionId: string | null
  sectionName: string | null
  status: string
  createdAt: string
}
interface CountMap { pending?: number; under_review?: number; approved?: number; enrolled?: number; rejected?: number; cancelled?: number; completed?: number }
interface ApplicationOption { id: string; applicantName: string; applicantEmail: string; academicYearName: string | null; intendedGradeLevelName: string | null }
interface SectionOption { id: string; name: string; academicYearId: string; gradeLevelName: string | null }

const columns: DataTableColumn[] = [
  { key: 'student', label: 'Student' },
  { key: 'academicYearName', label: 'Year' },
  { key: 'gradeLevelName', label: 'Grade' },
  { key: 'sectionName', label: 'Section' },
  { key: 'status', label: 'Status' },
]

const filterStatus = ref('open')
const filterYear = ref('')
const filterSearch = ref('')
const yearOptions = ref<{ value: string; label: string }[]>([])
const statusOptions = [
  { value: 'open', label: 'Open (needs action)' },
  { value: 'pending', label: 'Pending' },
  { value: 'under_review', label: 'Under review' },
  { value: 'approved', label: 'Approved' },
  { value: 'enrolled', label: 'Enrolled' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All' },
]

const { data, pending, refresh } = await useAsyncData<EnrollmentRow[]>('enrollments-list', () =>
  apiFetch<EnrollmentRow[]>('/api/enrollments'),
)
const rows = computed(() => data.value ?? [])

const filteredRows = computed(() => rows.value.filter((r) => {
  if (filterStatus.value === 'open') {
    if (!['pending', 'under_review', 'approved'].includes(r.status)) return false
  } else if (filterStatus.value !== 'all' && r.status !== filterStatus.value) return false
  if (filterYear.value && r.academicYearId !== filterYear.value) return false
  if (filterSearch.value) {
    const t = filterSearch.value.toLowerCase()
    const hay = `${r.studentName} ${r.studentEmail} ${r.studentNumber ?? ''}`.toLowerCase()
    if (!hay.includes(t)) return false
  }
  return true
}))

const { data: countsData, refresh: refreshCounts } = await useAsyncData<CountMap>('enrollments-counts', () =>
  apiFetch<CountMap>('/api/enrollments/stats'),
)
const counts = computed(() => countsData.value ?? {})

watch([filterStatus, filterYear, filterSearch], () => {
  refresh()
  refreshCounts()
})

const approvedOptions = ref<{ value: string; label: string }[]>([])
const sectionOptions = ref<{ value: string; label: string }[]>([])
const createOpen = ref(false)
const creating = ref(false)
const formError = ref<string | null>(null)
const errors = reactive<Record<string, string | null>>({ applicationId: null, sectionId: null })
const form = reactive({ applicationId: '', sectionId: '' })

onMounted(async () => {
  try {
    const [years, apps, sections] = await Promise.all([
      apiFetch<{ id: string; name: string }[]>('/api/academic/years'),
      apiFetch<ApplicationOption[]>('/api/registrations?status=approved'),
      apiFetch<SectionOption[]>('/api/academic/sections'),
    ])
    yearOptions.value = years.map((y) => ({ value: y.id, label: y.name }))
    approvedOptions.value = apps.map((a) => ({
      value: a.id,
      label: `${a.applicantName} (${a.applicantEmail}) · ${a.academicYearName ?? '—'} · ${a.intendedGradeLevelName ?? '—'}`,
    }))
    sectionOptions.value = sections.map((s) => ({ value: s.id, label: `${s.gradeLevelName ?? '—'} · ${s.name}` }))
  } catch (err: unknown) {
    console.error('Failed to load options', err)
  }
})

function openCreate() {
  form.applicationId = ''
  form.sectionId = ''
  errors.applicationId = null
  errors.sectionId = null
  formError.value = null
  createOpen.value = true
}

async function onCreate() {
  errors.applicationId = null
  errors.sectionId = null
  formError.value = null
  if (!form.applicationId) {
    errors.applicationId = 'Select an approved application'
    return
  }
  creating.value = true
  try {
    const created = await apiFetch<{ id: string }>('/api/enrollments', {
      method: 'POST',
      body: { applicationId: form.applicationId, sectionId: form.sectionId || null },
    })
    createOpen.value = false
    await router.push(`/dashboard/admin/enrollments/${created.id}`)
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) {
      errors.applicationId = e.fieldErrors.applicationId ?? null
      errors.sectionId = e.fieldErrors.sectionId ?? null
    }
    if (!errors.applicationId && !errors.sectionId) formError.value = e?.message || 'Could not create enrollment.'
  } finally {
    creating.value = false
  }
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
.student-name { display: block; font-weight: 500; color: var(--color-primary-900); }
.student-meta { display: block; font-size: 0.8125rem; color: var(--color-primary-500); }
.form { display: flex; flex-direction: column; gap: 1rem; }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

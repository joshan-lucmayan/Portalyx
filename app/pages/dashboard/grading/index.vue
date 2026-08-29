<template>
  <div>
    <PageHeader
      title="Grade sheets"
      :description="isTeacher ? 'Enter and submit grades for your class assignments.' : 'Review, finalize, and release teacher grade sheets.'"
    />

    <div v-if="isTeacher" class="assignments">
      <h2 class="section-title">My assignments</h2>
      <div v-if="assignmentsPending" class="loading-block">Loading…</div>
      <EmptyState
        v-else-if="assignments.length === 0"
        title="No assignments yet"
        description="Once the administration assigns you classes, your grade sheets will appear here."
      />
      <div v-else class="assignment-grid">
        <div v-for="a in assignments" :key="a.id" class="assignment-card">
          <p class="assignment__subject">{{ a.subjectCode }} — {{ a.subjectName }}</p>
          <p class="assignment__meta">{{ a.gradeLevelName ?? '—' }} · {{ a.sectionName ?? '—' }} · {{ a.academicYearName ?? '—' }}</p>
          <AppButton size="sm" variant="secondary" @click="openNewSheet(a)">Grade sheet</AppButton>
        </div>
      </div>
    </div>

    <div class="mt-4">
      <h2 class="section-title">{{ isTeacher ? 'My grade sheets' : 'All grade sheets' }}</h2>
      <div v-if="!isTeacher" class="filters">
        <AppSelect v-model="filterStatus" label="Status" :options="statusOptions" placeholder="All" />
        <AppSelect v-model="filterYear" label="Academic year" :options="yearOptions" placeholder="All years" />
        <AppField v-model="filterSearch" label="Search" placeholder="Teacher or subject" />
      </div>
      <div v-if="sheetsPending" class="loading-block">Loading…</div>
      <DataTable v-else :columns="columns" :rows="filteredSheets" :row-key="'id'">
        <template #cell-sheet="{ row }">
          <NuxtLink :to="`/dashboard/grading/sheets/${(row as SheetRow).id}`">
            <span class="sheet-name">{{ (row as SheetRow).subjectCode }} — {{ (row as SheetRow).subjectName }}</span>
            <span class="sheet-meta">{{ (row as SheetRow).sectionName }} · {{ (row as SheetRow).gradingPeriodName }}</span>
          </NuxtLink>
        </template>
        <template v-if="!isTeacher" #cell-teacherName="{ value }">{{ value }}</template>
        <template #cell-status="{ value }">
          <StatusBadge :tone="statusMeta(value as string).tone" :label="statusMeta(value as string).label" />
        </template>
        <template #cell-releasedAt="{ value }">
          {{ value ? formatDate(value as string) : '—' }}
        </template>
        <template #actions="{ row }">
          <AppButton size="sm" variant="secondary" :to="`/dashboard/grading/sheets/${(row as SheetRow).id}`">Open</AppButton>
        </template>
        <template #empty>
          <EmptyState title="No grade sheets yet" description="Create a grade sheet from one of your assignments." />
        </template>
      </DataTable>
    </div>

    <AppModal :open="sheetOpen" title="New grade sheet" @update:open="sheetOpen = $event">
      <form class="form" @submit.prevent="onCreateSheet">
        <p class="muted">{{ activeAssignment ? `${activeAssignment.subjectCode} — ${activeAssignment.subjectName} · ${activeAssignment.sectionName}` : '' }}</p>
        <AppSelect
          v-model="form.gradingPeriodId"
          label="Grading period"
          :options="periodOptions"
          placeholder="Select period"
          :error="errors.gradingPeriodId"
          required
        />
        <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="sheetOpen = false">Cancel</AppButton>
        <AppButton variant="primary" :loading="creating" @click="onCreateSheet">Open sheet</AppButton>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'
import { useAuth } from '~/composables/useAuth'
import { statusMeta } from '~/utils/status'
import DataTable, { type DataTableColumn } from '~/components/ui/DataTable.vue'

definePageMeta({ layout: 'app', middleware: 'auth' })
useSeoMeta({ title: 'Grade sheets' })

const auth = useAuth()
const router = useRouter()
const isTeacher = computed(() => auth.hasRole('teacher'))

interface SheetRow {
  id: string
  status: string
  releasedAt: string | null
  teacherUserId: string | null
  teacherName: string | null
  subjectCode: string | null
  subjectName: string | null
  sectionName: string | null
  gradeLevelName: string | null
  academicYearName: string | null
  academicYearId: string | null
  gradingPeriodId: string
  gradingPeriodName: string | null
  entryCount: number
}
interface AssignmentRow {
  id: string
  subjectCode: string | null
  subjectName: string | null
  sectionName: string | null
  gradeLevelName: string | null
  academicYearId: string
  academicYearName: string | null
  isActive: boolean
}

const columns = computed<DataTableColumn[]>(() => {
  const base: DataTableColumn[] = [{ key: 'sheet', label: 'Sheet' }]
  if (!isTeacher.value) base.push({ key: 'teacherName', label: 'Teacher' })
  base.push(
    { key: 'gradeLevelName', label: 'Grade' },
    { key: 'gradingPeriodName', label: 'Period' },
    { key: 'entryCount', label: 'Students' },
    { key: 'status', label: 'Status' },
    { key: 'releasedAt', label: 'Released' },
  )
  return base
})

const filterStatus = ref('all')
const filterYear = ref('')
const filterSearch = ref('')
const yearOptions = ref<{ value: string; label: string }[]>([])
const statusOptions = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open (needs action)' },
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'finalized', label: 'Finalized' },
  { value: 'locked', label: 'Locked' },
]

const { data: sheets, pending: sheetsPending, refresh: refreshSheets } = await useAsyncData<SheetRow[]>('grade-sheets', () =>
  apiFetch<SheetRow[]>('/api/grading/sheets'),
)

const filteredSheets = computed(() => (sheets.value ?? []).filter((r) => {
  if (isTeacher.value && r.teacherUserId !== auth.user.value?.id) return false
  if (filterStatus.value === 'open') {
    if (!['draft', 'submitted', 'reviewed'].includes(r.status)) return false
  } else if (filterStatus.value !== 'all' && r.status !== filterStatus.value) return false
  if (filterYear.value && r.academicYearId !== filterYear.value) return false
  if (filterSearch.value) {
    const t = filterSearch.value.toLowerCase()
    const hay = `${r.teacherName ?? ''} ${r.subjectCode ?? ''} ${r.subjectName ?? ''}`.toLowerCase()
    if (!hay.includes(t)) return false
  }
  return true
}))

watch([filterStatus, filterYear, filterSearch], () => refreshSheets())

const assignments = ref<AssignmentRow[]>([])
const assignmentsPending = ref(true)
const periodOptions = ref<{ value: string; label: string }[]>([])

onMounted(async () => {
  try {
    const [years, periods] = await Promise.all([
      apiFetch<{ id: string; name: string }[]>('/api/academic/years'),
      apiFetch<{ id: string; name: string; academicYearId: string }[]>('/api/academic/grading-periods'),
    ])
    yearOptions.value = years.map((y) => ({ value: y.id, label: y.name }))
    periodOptions.value = periods.map((p) => ({ value: p.id, label: p.name }))
    if (isTeacher.value) {
      const list = await apiFetch<AssignmentRow[]>(`/api/academic/teacher-assignments?teacherUserId=${auth.user.value?.id}`)
      assignments.value = list.filter((a) => a.isActive)
    }
  } catch (err: unknown) {
    console.error('Failed to load grading options', err)
  } finally {
    assignmentsPending.value = false
  }
})

const sheetOpen = ref(false)
const activeAssignment = ref<AssignmentRow | null>(null)
const creating = ref(false)
const formError = ref<string | null>(null)
const errors = reactive<Record<string, string | null>>({ gradingPeriodId: null })
const form = reactive({ gradingPeriodId: '' })

function openNewSheet(a: AssignmentRow) {
  activeAssignment.value = a
  form.gradingPeriodId = ''
  errors.gradingPeriodId = null
  formError.value = null
  sheetOpen.value = true
}

async function onCreateSheet() {
  errors.gradingPeriodId = null
  formError.value = null
  if (!form.gradingPeriodId) {
    errors.gradingPeriodId = 'Select a grading period'
    return
  }
  if (!activeAssignment.value) return
  creating.value = true
  try {
    const sheet = await apiFetch<{ id: string }>('/api/grading/sheets', {
      method: 'POST',
      body: { assignmentId: activeAssignment.value.id, gradingPeriodId: form.gradingPeriodId },
    })
    sheetOpen.value = false
    await router.push(`/dashboard/grading/sheets/${sheet.id}`)
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) errors.gradingPeriodId = e.fieldErrors.gradingPeriodId ?? null
    if (!errors.gradingPeriodId) formError.value = e?.message || 'Could not open the grade sheet.'
  } finally {
    creating.value = false
  }
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}
</script>

<style scoped>
.section-title { font-size: 1.0625rem; font-weight: 600; color: var(--color-primary-900); margin-bottom: 0.75rem; }
.assignments { margin-bottom: 1.5rem; }
.assignment-grid { display: grid; grid-template-columns: 1fr; gap: 0.75rem; }
@media (min-width: 640px) { .assignment-grid { grid-template-columns: repeat(2, 1fr); } }
@media (min-width: 1024px) { .assignment-grid { grid-template-columns: repeat(3, 1fr); } }
.assignment-card { background: #fff; border: 1px solid var(--color-border); border-radius: 0.625rem; padding: 1rem; display: flex; flex-direction: column; gap: 0.375rem; align-items: flex-start; }
.assignment__subject { font-weight: 600; color: var(--color-primary-900); }
.assignment__meta { font-size: 0.8125rem; color: var(--color-primary-500); margin-bottom: 0.375rem; }
.filters { display: grid; grid-template-columns: 1fr; gap: 0.75rem; margin-bottom: 1rem; max-width: 60rem; }
@media (min-width: 768px) { .filters { grid-template-columns: 1fr 1fr 2fr; } }
.mt-4 { margin-top: 1.5rem; }
.sheet-name { display: block; font-weight: 500; color: var(--color-primary-900); }
.sheet-meta { display: block; font-size: 0.8125rem; color: var(--color-primary-500); }
.form { display: flex; flex-direction: column; gap: 1rem; }
.muted { color: var(--color-primary-500); font-size: 0.875rem; }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

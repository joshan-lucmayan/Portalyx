<template>
  <div>
    <PageHeader title="Teacher assignments" description="Assign teachers to subjects and sections for an academic year.">
      <template #actions>
        <AppButton variant="primary" @click="openCreate">New assignment</AppButton>
      </template>
    </PageHeader>

    <div class="filters">
      <AppSelect v-model="filterYear" label="Academic year" :options="yearOptions" placeholder="All years" />
    </div>

    <div v-if="pending" class="loading-block">Loading…</div>
    <DataTable v-else :columns="columns" :rows="filteredRows" :row-key="'id'">
      <template #cell-isActive="{ value }">
        <StatusBadge v-if="value" tone="success" label="Active" />
        <StatusBadge v-else tone="neutral" label="Inactive" />
      </template>
      <template #actions="{ row }">
        <AppButton size="sm" :variant="(row as AssignmentRow).isActive ? 'secondary' : 'ghost'" @click="toggleActive(row as AssignmentRow)">
          {{ (row as AssignmentRow).isActive ? 'Deactivate' : 'Activate' }}
        </AppButton>
        <AppButton size="sm" variant="ghost" @click="askDelete(row as AssignmentRow)">Delete</AppButton>
      </template>
      <template #empty>
        <EmptyState title="No assignments yet" description="Assign a teacher to a subject and section for the academic year." />
      </template>
    </DataTable>

    <AppModal :open="modalOpen" :title="editing ? 'Edit assignment' : 'New teacher assignment'" @update:open="modalOpen = $event">
      <form class="form" @submit.prevent="onSubmit">
        <AppSelect v-model="form.academicYearId" label="Academic year" :options="yearOptions" placeholder="Select year" :error="errors.academicYearId" required />
        <AppSelect v-model="form.sectionId" label="Section" :options="sectionOptions" placeholder="Select section" :error="errors.sectionId" required />
        <AppSelect v-model="form.subjectId" label="Subject" :options="subjectOptions" placeholder="Select subject" :error="errors.subjectId" required />
        <AppSelect v-model="form.teacherUserId" label="Teacher" :options="teacherOptions" placeholder="Select teacher" :error="errors.teacherUserId" required />
        <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="modalOpen = false">Cancel</AppButton>
        <AppButton variant="primary" :loading="submitting" @click="onSubmit">Save</AppButton>
      </template>
    </AppModal>

    <AppModal :open="confirmOpen" title="Delete assignment?" @update:open="confirmOpen = $event">
      <ConfirmDialog
        :body="`This will permanently delete the assignment.`"
        :loading="deleting"
        @confirm="onDelete"
        @cancel="confirmOpen = false"
      />
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'
import DataTable, { type DataTableColumn } from '~/components/ui/DataTable.vue'

definePageMeta({ layout: 'app', middleware: ['auth', 'admin-only'] })
useSeoMeta({ title: 'Teacher assignments' })

interface AssignmentRow {
  id: string
  teacherUserId: string
  subjectId: string
  sectionId: string
  academicYearId: string
  isActive: boolean
  teacherName: string | null
  subjectCode: string | null
  subjectName: string | null
  sectionName: string | null
  academicYearName: string | null
  gradeLevelName: string | null
}
interface YearOpt { id: string; name: string }
interface SectionOpt { id: string; name: string; academicYearId: string; gradeLevelName: string | null }
interface SubjectOpt { id: string; code: string; name: string; gradeLevelId: string | null }
interface TeacherOpt { id: string; firstName: string; lastName: string }

const columns: DataTableColumn[] = [
  { key: 'teacherName', label: 'Teacher' },
  { key: 'subjectCode', label: 'Subject' },
  { key: 'gradeLevelName', label: 'Grade' },
  { key: 'sectionName', label: 'Section' },
  { key: 'academicYearName', label: 'Year' },
  { key: 'isActive', label: 'Status' },
]

const { data, pending, refresh } = await useAsyncData<AssignmentRow[]>('admin-teacher-assignments', () =>
  apiFetch<AssignmentRow[]>('/api/academic/teacher-assignments'),
)
const rows = computed(() => data.value ?? [])

const filterYear = ref('')
const filteredRows = computed(() => rows.value.filter((r) => !filterYear.value || r.academicYearId === filterYear.value))

const yearOptions = ref<{ value: string; label: string }[]>([])
const sectionOptions = ref<{ value: string; label: string }[]>([])
const subjectOptions = ref<{ value: string; label: string }[]>([])
const teacherOptions = ref<{ value: string; label: string }[]>([])

onMounted(async () => {
  try {
    const [years, sections, subjects, teachers] = await Promise.all([
      apiFetch<YearOpt[]>('/api/academic/years'),
      apiFetch<SectionOpt[]>('/api/academic/sections'),
      apiFetch<SubjectOpt[]>('/api/academic/subjects'),
      apiFetch<TeacherOpt[]>('/api/academic/teachers'),
    ])
    yearOptions.value = years.map((y) => ({ value: y.id, label: y.name }))
    sectionOptions.value = sections.map((s) => ({ value: s.id, label: `${s.gradeLevelName ?? '—'} · ${s.name}` }))
    subjectOptions.value = subjects.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` }))
    teacherOptions.value = teachers.map((t) => ({ value: t.id, label: `${t.firstName} ${t.lastName}` }))
  } catch (err: unknown) {
    console.error('Failed to load form options', err)
  }
})

const modalOpen = ref(false)
const editing = ref<AssignmentRow | null>(null)
const submitting = ref(false)
const formError = ref<string | null>(null)
const errors = reactive<Record<string, string | null>>({ academicYearId: null, sectionId: null, subjectId: null, teacherUserId: null })
const form = reactive({ academicYearId: '', sectionId: '', subjectId: '', teacherUserId: '' })

const confirmOpen = ref(false)
const toDelete = ref<AssignmentRow | null>(null)
const deleting = ref(false)

function openCreate() {
  editing.value = null
  form.academicYearId = filterYear.value || (yearOptions.value[0]?.value ?? '')
  form.sectionId = ''; form.subjectId = ''; form.teacherUserId = ''
  errors.academicYearId = null; errors.sectionId = null; errors.subjectId = null; errors.teacherUserId = null
  formError.value = null
  modalOpen.value = true
}
function askDelete(row: AssignmentRow) { toDelete.value = row; confirmOpen.value = true }

async function onSubmit() {
  errors.academicYearId = null; errors.sectionId = null; errors.subjectId = null; errors.teacherUserId = null
  formError.value = null
  submitting.value = true
  try {
    await apiFetch('/api/academic/teacher-assignments', { method: 'POST', body: form })
    await refresh()
    setTimeout(() => (modalOpen.value = false), 200)
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) {
      errors.academicYearId = e.fieldErrors.academicYearId ?? null
      errors.sectionId = e.fieldErrors.sectionId ?? null
      errors.subjectId = e.fieldErrors.subjectId ?? null
      errors.teacherUserId = e.fieldErrors.teacherUserId ?? null
    }
    if (!Object.values(errors).some(Boolean)) formError.value = e?.message || 'Could not create assignment.'
  } finally {
    submitting.value = false
  }
}

async function toggleActive(row: AssignmentRow) {
  try {
    await apiFetch(`/api/academic/teacher-assignments/${row.id}`, { method: 'PATCH', body: { isActive: !row.isActive } })
    await refresh()
  } catch (err: unknown) {
    const e = err as { message?: string }
    formError.value = e?.message || 'Could not update assignment.'
  }
}

async function onDelete() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await apiFetch(`/api/academic/teacher-assignments/${toDelete.value.id}`, { method: 'DELETE' })
    confirmOpen.value = false
    await refresh()
  } catch (err: unknown) {
    const e = err as { message?: string }
    formError.value = e?.message || 'Could not delete.'
  } finally {
    deleting.value = false
  }
}
</script>

<style scoped>
.filters { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; max-width: 36rem; margin-bottom: 1rem; }
.form { display: flex; flex-direction: column; gap: 1rem; }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

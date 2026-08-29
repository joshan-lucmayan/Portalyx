<template>
  <div>
    <PageHeader title="Sections" description="Create class sections per academic year and grade level.">
      <template #actions>
        <AppButton variant="primary" @click="openCreate">New section</AppButton>
      </template>
    </PageHeader>

    <div class="filters">
      <AppSelect v-model="filterYear" label="Academic year" :options="yearOptions" placeholder="All years" />
      <AppSelect v-model="filterGrade" label="Grade level" :options="gradeOptions" placeholder="All grades" />
    </div>

    <div v-if="pending" class="loading-block">Loading…</div>
    <DataTable v-else :columns="columns" :rows="filteredRows" :row-key="'id'">
      <template #actions="{ row }">
        <AppButton size="sm" variant="secondary" @click="openEdit(row as SectionRow)">Edit</AppButton>
        <AppButton size="sm" variant="ghost" @click="askDelete(row as SectionRow)">Delete</AppButton>
      </template>
      <template #empty>
        <EmptyState title="No sections yet" description="Create sections like 'Rizal' or 'Bonifacio' for a grade level and year." />
      </template>
    </DataTable>

    <AppModal :open="modalOpen" :title="editing ? 'Edit section' : 'New section'" @update:open="modalOpen = $event">
      <form class="form" @submit.prevent="onSubmit">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <AppSelect v-model="form.academicYearId" label="Academic year" :options="yearOptions" placeholder="Select year" :error="errors.academicYearId" required />
          <AppSelect v-model="form.gradeLevelId" label="Grade level" :options="gradeOptions" placeholder="Select grade" :error="errors.gradeLevelId" required />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <AppField v-model="form.name" label="Section name" placeholder="Rizal" :error="errors.name" required />
          <AppField v-model.number="form.capacity" label="Capacity" type="number" :error="errors.capacity" />
        </div>
        <AppSelect
          v-model="form.adviserUserId"
          label="Adviser (optional)"
          :options="teacherOptions"
          placeholder="No adviser"
        />
        <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="modalOpen = false">Cancel</AppButton>
        <AppButton variant="primary" :loading="submitting" @click="onSubmit">Save</AppButton>
      </template>
    </AppModal>

    <AppModal :open="confirmOpen" title="Delete section?" @update:open="confirmOpen = $event">
      <ConfirmDialog
        :body="`This will permanently delete ${toDelete?.academicYearName ?? ''} - ${toDelete?.gradeLevelName ?? ''} - ${toDelete?.name ?? ''}.`"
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
useSeoMeta({ title: 'Sections' })

interface SectionRow {
  id: string
  academicYearId: string
  gradeLevelId: string
  name: string
  capacity: number
  adviserUserId: string | null
  academicYearName: string | null
  gradeLevelName: string | null
  adviserName: string | null
}
interface YearOpt { id: string; name: string }
interface GradeOpt { id: string; name: string }
interface TeacherOpt { id: string; firstName: string; lastName: string }

const columns: DataTableColumn[] = [
  { key: 'academicYearName', label: 'Year' },
  { key: 'gradeLevelName', label: 'Grade' },
  { key: 'name', label: 'Section' },
  { key: 'capacity', label: 'Capacity' },
  { key: 'adviserName', label: 'Adviser' },
]

const { data, pending, refresh } = await useAsyncData<SectionRow[]>('admin-sections', () =>
  apiFetch<SectionRow[]>('/api/academic/sections'),
)
const rows = computed(() => data.value ?? [])

const filterYear = ref('')
const filterGrade = ref('')
const filteredRows = computed(() => rows.value.filter((r) =>
  (!filterYear.value || r.academicYearId === filterYear.value) &&
  (!filterGrade.value || r.gradeLevelId === filterGrade.value)
))

const yearOptions = ref<{ value: string; label: string }[]>([])
const gradeOptions = ref<{ value: string; label: string }[]>([])
const teacherOptions = ref<{ value: string; label: string }[]>([])

onMounted(async () => {
  try {
    const [years, grades, teachers] = await Promise.all([
      apiFetch<YearOpt[]>('/api/academic/years'),
      apiFetch<GradeOpt[]>('/api/academic/grade-levels'),
      apiFetch<TeacherOpt[]>('/api/academic/teachers'),
    ])
    yearOptions.value = years.map((y) => ({ value: y.id, label: y.name }))
    gradeOptions.value = grades.map((g) => ({ value: g.id, label: g.name }))
    teacherOptions.value = teachers.map((t) => ({ value: t.id, label: `${t.firstName} ${t.lastName}` }))
  } catch (err: unknown) {
    console.error('Failed to load form options', err)
  }
})

const modalOpen = ref(false)
const editing = ref<SectionRow | null>(null)
const submitting = ref(false)
const formError = ref<string | null>(null)
const errors = reactive<Record<string, string | null>>({ name: null, academicYearId: null, gradeLevelId: null, capacity: null })
const form = reactive({ name: '', academicYearId: '', gradeLevelId: '', capacity: 40, adviserUserId: '' })

const confirmOpen = ref(false)
const toDelete = ref<SectionRow | null>(null)
const deleting = ref(false)

function openCreate() {
  editing.value = null
  form.name = ''
  form.academicYearId = filterYear.value || (yearOptions.value[0]?.value ?? '')
  form.gradeLevelId = filterGrade.value || (gradeOptions.value[0]?.value ?? '')
  form.capacity = 40
  form.adviserUserId = ''
  errors.name = null; errors.academicYearId = null; errors.gradeLevelId = null; errors.capacity = null
  formError.value = null
  modalOpen.value = true
}
function openEdit(row: SectionRow) {
  editing.value = row
  form.name = row.name
  form.academicYearId = row.academicYearId
  form.gradeLevelId = row.gradeLevelId
  form.capacity = row.capacity
  form.adviserUserId = row.adviserUserId ?? ''
  errors.name = null; errors.academicYearId = null; errors.gradeLevelId = null; errors.capacity = null
  formError.value = null
  modalOpen.value = true
}
function askDelete(row: SectionRow) { toDelete.value = row; confirmOpen.value = true }

async function onSubmit() {
  errors.name = null; errors.academicYearId = null; errors.gradeLevelId = null; errors.capacity = null
  formError.value = null
  submitting.value = true
  try {
    const body = { ...form, adviserUserId: form.adviserUserId || null }
    if (editing.value) {
      await apiFetch(`/api/academic/sections/${editing.value.id}`, { method: 'PATCH', body })
    } else {
      await apiFetch('/api/academic/sections', { method: 'POST', body })
    }
    await refresh()
    setTimeout(() => (modalOpen.value = false), 200)
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) {
      errors.name = e.fieldErrors.name ?? null
      errors.academicYearId = e.fieldErrors.academicYearId ?? null
      errors.gradeLevelId = e.fieldErrors.gradeLevelId ?? null
      errors.capacity = e.fieldErrors.capacity ?? null
    }
    if (!Object.values(errors).some(Boolean)) formError.value = e?.message || 'Could not save section.'
  } finally {
    submitting.value = false
  }
}

async function onDelete() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await apiFetch(`/api/academic/sections/${toDelete.value.id}`, { method: 'DELETE' })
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
@media (min-width: 768px) { .filters { grid-template-columns: 1fr 1fr 1fr; } }
.form { display: flex; flex-direction: column; gap: 1rem; }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

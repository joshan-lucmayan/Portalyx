<template>
  <div>
    <div class="back-link">
      <NuxtLink to="/dashboard/admin/academic/years">← All academic years</NuxtLink>
    </div>
    <PageHeader :title="yearName || 'Academic year'" :description="`Manage grading periods (quarters, semesters, etc.) for this year.`">
      <template #actions>
        <AppButton variant="primary" @click="openCreate">New grading period</AppButton>
      </template>
    </PageHeader>

    <div v-if="pending" class="loading-block">Loading…</div>
    <DataTable
      v-else
      :columns="columns"
      :rows="rows"
      :row-key="'id'"
      :striped="true"
    >
      <template #cell-isCurrent="{ value }">
        <StatusBadge v-if="value" tone="accent" label="Current" />
        <span v-else class="muted">—</span>
      </template>
      <template #cell-range="{ row }">
        {{ formatDate((row as PeriodRow).startDate) }} → {{ formatDate((row as PeriodRow).endDate) }}
      </template>
      <template #actions="{ row }">
        <AppButton size="sm" variant="secondary" @click="openEdit(row as PeriodRow)">Edit</AppButton>
        <AppButton
          v-if="!(row as PeriodRow).isCurrent"
          size="sm"
          variant="ghost"
          @click="setCurrent(row as PeriodRow)"
        >
          Set current
        </AppButton>
        <AppButton size="sm" variant="ghost" @click="askDelete(row as PeriodRow)">Delete</AppButton>
      </template>
      <template #empty>
        <EmptyState title="No grading periods yet" description="Add the first period (e.g. Quarter 1) for this academic year.">
          <template #action>
            <AppButton variant="primary" @click="openCreate">New grading period</AppButton>
          </template>
        </EmptyState>
      </template>
    </DataTable>

    <AppModal :open="modalOpen" :title="editing ? 'Edit grading period' : 'New grading period'" @update:open="modalOpen = $event">
      <form class="form" @submit.prevent="onSubmit">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <AppField v-model="form.name" label="Name" placeholder="Quarter 1" :error="errors.name" required />
          <AppField v-model.number="form.sortOrder" label="Sort order" type="number" :error="errors.sortOrder" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <AppField v-model="form.startDate" label="Start date" type="date" :error="errors.startDate" required />
          <AppField v-model="form.endDate" label="End date" type="date" :error="errors.endDate" required />
        </div>
        <label class="checkbox-row">
          <input type="checkbox" v-model="form.setCurrent" />
          <span>Set as current period</span>
        </label>
        <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="modalOpen = false">Cancel</AppButton>
        <AppButton variant="primary" :loading="submitting" @click="onSubmit">Save</AppButton>
      </template>
    </AppModal>

    <AppModal :open="confirmOpen" title="Delete grading period?" @update:open="confirmOpen = $event">
      <ConfirmDialog
        :body="`This will permanently delete ${toDelete?.name ?? ''}. This cannot be undone.`"
        :loading="deleting"
        @confirm="onDelete"
        @cancel="confirmOpen = false"
      />
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'
import DataTable, { type DataTableColumn } from '~/components/ui/DataTable.vue'

definePageMeta({ layout: 'app', middleware: ['auth', 'admin-only'] })

const route = useRoute()
const yearId = computed(() => String(route.params.id))

interface PeriodRow {
  id: string
  name: string
  sortOrder: number
  startDate: string
  endDate: string
  isCurrent: boolean
}
interface YearRow { id: string; name: string; isCurrent: boolean }

const { data: year } = await useAsyncData<YearRow | null>(`admin-year-${yearId.value}`, () =>
  apiFetch<YearRow>(`/api/academic/years/${yearId.value}`),
)
const yearName = computed(() => year.value?.name ?? '')

const columns: DataTableColumn[] = [
  { key: 'sortOrder', label: '#' },
  { key: 'name', label: 'Name' },
  { key: 'range', label: 'Range' },
  { key: 'isCurrent', label: 'Status' },
]

const { data, pending, refresh } = await useAsyncData<PeriodRow[]>(`admin-periods-${yearId.value}`, () =>
  apiFetch<PeriodRow[]>(`/api/academic/grading-periods?academicYearId=${yearId.value}`),
)
const rows = computed(() => (data.value ?? []).slice().sort((a, b) => a.sortOrder - b.sortOrder))

useSeoMeta({ title: () => `Grading periods · ${yearName.value}` })

const modalOpen = ref(false)
const editing = ref<PeriodRow | null>(null)
const submitting = ref(false)
const formError = ref<string | null>(null)
const errors = reactive<Record<string, string | null>>({ name: null, startDate: null, endDate: null, sortOrder: null })
const form = reactive({ name: '', startDate: '', endDate: '', sortOrder: 1, setCurrent: false })

const confirmOpen = ref(false)
const toDelete = ref<PeriodRow | null>(null)
const deleting = ref(false)

function openCreate() {
  editing.value = null
  form.name = ''; form.startDate = ''; form.endDate = ''; form.sortOrder = (rows.value.length + 1); form.setCurrent = false
  errors.name = null; errors.startDate = null; errors.endDate = null; errors.sortOrder = null
  formError.value = null
  modalOpen.value = true
}
function openEdit(row: PeriodRow) {
  editing.value = row
  form.name = row.name
  form.startDate = row.startDate.slice(0, 10)
  form.endDate = row.endDate.slice(0, 10)
  form.sortOrder = row.sortOrder
  form.setCurrent = row.isCurrent
  errors.name = null; errors.startDate = null; errors.endDate = null; errors.sortOrder = null
  formError.value = null
  modalOpen.value = true
}
function askDelete(row: PeriodRow) { toDelete.value = row; confirmOpen.value = true }

async function onSubmit() {
  errors.name = null; errors.startDate = null; errors.endDate = null; errors.sortOrder = null
  formError.value = null
  submitting.value = true
  try {
    if (editing.value) {
      await apiFetch(`/api/academic/grading-periods/${editing.value.id}`, { method: 'PATCH', body: form })
    } else {
      await apiFetch('/api/academic/grading-periods', { method: 'POST', body: { ...form, academicYearId: yearId.value } })
    }
    await refresh()
    setTimeout(() => (modalOpen.value = false), 200)
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) {
      errors.name = e.fieldErrors.name ?? null
      errors.startDate = e.fieldErrors.startDate ?? null
      errors.endDate = e.fieldErrors.endDate ?? null
      errors.sortOrder = e.fieldErrors.sortOrder ?? null
    }
    if (!Object.values(errors).some(Boolean)) formError.value = e?.message || 'Could not save period.'
  } finally {
    submitting.value = false
  }
}

async function setCurrent(row: PeriodRow) {
  try {
    await apiFetch(`/api/academic/grading-periods/${row.id}`, { method: 'PATCH', body: { isCurrent: true } })
    await refresh()
  } catch (err: unknown) {
    const e = err as { message?: string }
    formError.value = e?.message || 'Could not set current period.'
  }
}

async function onDelete() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await apiFetch(`/api/academic/grading-periods/${toDelete.value.id}`, { method: 'DELETE' })
    confirmOpen.value = false
    await refresh()
  } catch (err: unknown) {
    const e = err as { message?: string }
    formError.value = e?.message || 'Could not delete.'
  } finally {
    deleting.value = false
  }
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}
</script>

<style scoped>
.back-link { margin-bottom: 0.5rem; font-size: 0.875rem; }
.back-link a { color: var(--color-primary-700); }
.form { display: flex; flex-direction: column; gap: 1rem; }
.checkbox-row { display: flex; align-items: center; gap: 0.5rem; font-size: 0.9375rem; color: var(--color-primary-800); }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
.muted { color: var(--color-primary-500); }
</style>

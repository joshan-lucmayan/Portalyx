<template>
  <div>
    <PageHeader title="Academic years" description="Create school years and set which one is current.">
      <template #actions>
        <AppButton variant="primary" @click="openCreate">New academic year</AppButton>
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
        {{ formatDate((row as AcademicYearRow).startDate) }} → {{ formatDate((row as AcademicYearRow).endDate) }}
      </template>
      <template #cell-periods="{ row }">
        <NuxtLink :to="`/dashboard/admin/academic/years/${(row as AcademicYearRow).id}/periods`">
          Manage periods
        </NuxtLink>
      </template>
      <template #actions="{ row }">
        <AppButton size="sm" variant="secondary" @click="openEdit(row as AcademicYearRow)">Edit</AppButton>
        <AppButton
          v-if="!(row as AcademicYearRow).isCurrent"
          size="sm"
          variant="ghost"
          @click="setCurrent(row as AcademicYearRow)"
        >
          Set current
        </AppButton>
        <AppButton size="sm" variant="ghost" @click="askDelete(row as AcademicYearRow)">Delete</AppButton>
      </template>
      <template #empty>
        <EmptyState title="No academic years yet" description="Create your first school year to start building the structure.">
          <template #action>
            <AppButton variant="primary" @click="openCreate">New academic year</AppButton>
          </template>
        </EmptyState>
      </template>
    </DataTable>

    <AppModal :open="modalOpen" :title="editing ? 'Edit academic year' : 'New academic year'" @update:open="modalOpen = $event">
      <form class="form" @submit.prevent="onSubmit">
        <AppField v-model="form.name" label="Name" placeholder="2027-2028" :error="errors.name" required />
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <AppField v-model="form.startDate" label="Start date" type="date" :error="errors.startDate" required />
          <AppField v-model="form.endDate" label="End date" type="date" :error="errors.endDate" required />
        </div>
        <label class="checkbox-row">
          <input type="checkbox" v-model="form.setCurrent" />
          <span>Set as current academic year</span>
        </label>
        <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
        <AppAlert v-if="success" variant="success">Saved.</AppAlert>
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="modalOpen = false">Cancel</AppButton>
        <AppButton variant="primary" :loading="submitting" @click="onSubmit">Save</AppButton>
      </template>
    </AppModal>

    <AppModal :open="confirmOpen" title="Delete academic year?" @update:open="confirmOpen = $event">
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
import { reactive, ref } from 'vue'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'
import DataTable, { type DataTableColumn } from '~/components/ui/DataTable.vue'

definePageMeta({ layout: 'app', middleware: ['auth', 'admin-only'] })
useSeoMeta({ title: 'Academic years' })

interface AcademicYearRow {
  id: string
  name: string
  startDate: string
  endDate: string
  isCurrent: boolean
}

const columns: DataTableColumn[] = [
  { key: 'name', label: 'Name' },
  { key: 'range', label: 'Range' },
  { key: 'isCurrent', label: 'Status' },
  { key: 'periods', label: 'Periods' },
]

const { data, pending, refresh } = await useAsyncData<AcademicYearRow[]>('admin-academic-years', () =>
  apiFetch<AcademicYearRow[]>('/api/academic/years'),
)
const rows = computed(() => data.value ?? [])

const modalOpen = ref(false)
const editing = ref<AcademicYearRow | null>(null)
const submitting = ref(false)
const success = ref(false)
const formError = ref<string | null>(null)
const errors = reactive<Record<string, string | null>>({ name: null, startDate: null, endDate: null })
const form = reactive({ name: '', startDate: '', endDate: '', setCurrent: false })

const confirmOpen = ref(false)
const toDelete = ref<AcademicYearRow | null>(null)
const deleting = ref(false)

function openCreate() {
  editing.value = null
  form.name = ''
  form.startDate = ''
  form.endDate = ''
  form.setCurrent = false
  errors.name = null; errors.startDate = null; errors.endDate = null
  formError.value = null
  success.value = false
  modalOpen.value = true
}
function openEdit(row: AcademicYearRow) {
  editing.value = row
  form.name = row.name
  form.startDate = row.startDate.slice(0, 10)
  form.endDate = row.endDate.slice(0, 10)
  form.setCurrent = row.isCurrent
  errors.name = null; errors.startDate = null; errors.endDate = null
  formError.value = null
  success.value = false
  modalOpen.value = true
}
function askDelete(row: AcademicYearRow) { toDelete.value = row; confirmOpen.value = true }

async function onSubmit() {
  errors.name = null; errors.startDate = null; errors.endDate = null
  formError.value = null
  success.value = false
  submitting.value = true
  try {
    if (editing.value) {
      await apiFetch(`/api/academic/years/${editing.value.id}`, { method: 'PATCH', body: form })
    } else {
      await apiFetch('/api/academic/years', { method: 'POST', body: form })
    }
    success.value = true
    await refresh()
    setTimeout(() => (modalOpen.value = false), 600)
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) {
      errors.name = e.fieldErrors.name ?? null
      errors.startDate = e.fieldErrors.startDate ?? null
      errors.endDate = e.fieldErrors.endDate ?? null
    }
    if (!errors.name && !errors.startDate && !errors.endDate) {
      formError.value = e?.message || 'Could not save academic year.'
    }
  } finally {
    submitting.value = false
  }
}

async function setCurrent(row: AcademicYearRow) {
  try {
    await apiFetch(`/api/academic/years/${row.id}`, { method: 'PATCH', body: { isCurrent: true } })
    await refresh()
  } catch (err: unknown) {
    const e = err as { message?: string }
    formError.value = e?.message || 'Could not set current academic year.'
  }
}

async function onDelete() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await apiFetch(`/api/academic/years/${toDelete.value.id}`, { method: 'DELETE' })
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
.form { display: flex; flex-direction: column; gap: 1rem; }
.checkbox-row { display: flex; align-items: center; gap: 0.5rem; font-size: 0.9375rem; color: var(--color-primary-800); }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
.muted { color: var(--color-primary-500); }
</style>

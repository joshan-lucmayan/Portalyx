<template>
  <div>
    <PageHeader title="Grading components" description="Configure the components used to compute final grades.">
      <template #actions>
        <AppButton variant="primary" @click="openCreate">New component</AppButton>
      </template>
    </PageHeader>

    <AppAlert variant="info" class="mb-3">
      Final scores are the weighted average of component scores. The default weights shown here are used when teachers enter grades.
    </AppAlert>

    <div v-if="pending" class="loading-block">Loading…</div>
    <DataTable v-else :columns="columns" :rows="rows" :row-key="'id'">
      <template #cell-defaultWeight="{ value }">{{ value }}%</template>
      <template #cell-isActive="{ value }">
        <StatusBadge v-if="value" tone="success" label="Active" />
        <StatusBadge v-else tone="neutral" label="Inactive" />
      </template>
      <template #actions="{ row }">
        <AppButton size="sm" variant="secondary" @click="openEdit(row as ComponentRow)">Edit</AppButton>
        <AppButton size="sm" variant="ghost" @click="askDelete(row as ComponentRow)">Delete</AppButton>
      </template>
      <template #empty>
        <EmptyState title="No grading components" description="Add the components that make up a final grade (e.g. Written Works, Performance Tasks, Quarterly Assessment)." />
      </template>
    </DataTable>

    <AppModal :open="modalOpen" :title="editing ? 'Edit component' : 'New component'" @update:open="modalOpen = $event">
      <form class="form" @submit.prevent="onSubmit">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <AppField v-model="form.code" label="Code" placeholder="WW" :error="errors.code" required />
          <AppField v-model.number="form.defaultWeight" label="Weight (%)" type="number" min="0" max="100" :error="errors.defaultWeight" required />
        </div>
        <AppField v-model="form.name" label="Name" placeholder="Written Works" :error="errors.name" required />
        <AppField v-model.number="form.sortOrder" label="Sort order" type="number" :error="errors.sortOrder" />
        <label class="checkbox-row">
          <input v-model="form.isActive" type="checkbox" />
          <span>Active (used when computing grades)</span>
        </label>
        <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="modalOpen = false">Cancel</AppButton>
        <AppButton variant="primary" :loading="submitting" @click="onSubmit">Save</AppButton>
      </template>
    </AppModal>

    <AppModal :open="confirmOpen" title="Delete component?" @update:open="confirmOpen = $event">
      <ConfirmDialog
        :body="`Delete '${toDelete?.code ?? ''} — ${toDelete?.name ?? ''}'? Existing grade sheets are not affected.`"
        :loading="deleting"
        @confirm="onDelete"
        @cancel="confirmOpen = false"
      />
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'
import DataTable, { type DataTableColumn } from '~/components/ui/DataTable.vue'

definePageMeta({ layout: 'app', middleware: ['auth', 'admin-only'] })
useSeoMeta({ title: 'Grading components' })

interface ComponentRow {
  id: string
  code: string
  name: string
  defaultWeight: number
  sortOrder: number
  isActive: boolean
}

const columns: DataTableColumn[] = [
  { key: 'sortOrder', label: '#' },
  { key: 'code', label: 'Code' },
  { key: 'name', label: 'Name' },
  { key: 'defaultWeight', label: 'Weight' },
  { key: 'isActive', label: 'Status' },
]

const { data, pending, refresh } = await useAsyncData<ComponentRow[]>('admin-grade-components', () =>
  apiFetch<ComponentRow[]>('/api/grading/components?activeOnly=false'),
)
const rows = computed(() => data.value ?? [])

const modalOpen = ref(false)
const editing = ref<ComponentRow | null>(null)
const submitting = ref(false)
const formError = ref<string | null>(null)
const errors = reactive<Record<string, string | null>>({ code: null, name: null, defaultWeight: null, sortOrder: null })
const form = reactive({ code: '', name: '', defaultWeight: 0, sortOrder: 1, isActive: true })

const confirmOpen = ref(false)
const toDelete = ref<ComponentRow | null>(null)
const deleting = ref(false)

function openCreate() {
  editing.value = null
  form.code = ''
  form.name = ''
  form.defaultWeight = 0
  form.sortOrder = (rows.value.at(-1)?.sortOrder ?? 0) + 1
  form.isActive = true
  Object.keys(errors).forEach((k) => (errors[k as keyof typeof errors] = null))
  formError.value = null
  modalOpen.value = true
}

function openEdit(row: ComponentRow) {
  editing.value = row
  form.code = row.code
  form.name = row.name
  form.defaultWeight = row.defaultWeight
  form.sortOrder = row.sortOrder
  form.isActive = row.isActive
  Object.keys(errors).forEach((k) => (errors[k as keyof typeof errors] = null))
  formError.value = null
  modalOpen.value = true
}

function askDelete(row: ComponentRow) {
  toDelete.value = row
  confirmOpen.value = true
}

async function onSubmit() {
  Object.keys(errors).forEach((k) => (errors[k as keyof typeof errors] = null))
  formError.value = null
  submitting.value = true
  try {
    if (editing.value) {
      await apiFetch(`/api/grading/components/${editing.value.id}`, { method: 'PATCH', body: form })
    } else {
      await apiFetch('/api/grading/components', { method: 'POST', body: form })
    }
    await refresh()
    modalOpen.value = false
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) {
      for (const [k, v] of Object.entries(e.fieldErrors)) errors[k] = v
    }
    if (!Object.values(errors).some(Boolean)) formError.value = e?.message || 'Could not save the component.'
  } finally {
    submitting.value = false
  }
}

async function onDelete() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await apiFetch(`/api/grading/components/${toDelete.value.id}`, { method: 'DELETE' })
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
.mb-3 { margin-bottom: 0.75rem; }
.form { display: flex; flex-direction: column; gap: 1rem; }
.checkbox-row { display: flex; align-items: center; gap: 0.5rem; font-size: 0.9375rem; color: var(--color-primary-800); }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

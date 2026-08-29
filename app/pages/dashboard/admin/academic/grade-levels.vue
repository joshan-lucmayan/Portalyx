<template>
  <div>
    <PageHeader title="Grade levels" description="Manage the grade-level catalog used across the system.">
      <template #actions>
        <AppButton variant="primary" @click="openCreate">New grade level</AppButton>
      </template>
    </PageHeader>

    <div v-if="pending" class="loading-block">Loading…</div>
    <DataTable v-else :columns="columns" :rows="rows" :row-key="'id'">
      <template #actions="{ row }">
        <AppButton size="sm" variant="secondary" @click="openEdit(row as GradeLevelRow)">Edit</AppButton>
        <AppButton size="sm" variant="ghost" @click="askDelete(row as GradeLevelRow)">Delete</AppButton>
      </template>
      <template #empty>
        <EmptyState title="No grade levels yet" description="Add at least one grade level to start using the system." />
      </template>
    </DataTable>

    <AppModal :open="modalOpen" :title="editing ? 'Edit grade level' : 'New grade level'" @update:open="modalOpen = $event">
      <form class="form" @submit.prevent="onSubmit">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <AppField v-model="form.name" label="Name" placeholder="Grade 11" class="sm:col-span-2" :error="errors.name" required />
          <AppField v-model.number="form.sortOrder" label="Sort order" type="number" :error="errors.sortOrder" />
        </div>
        <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="modalOpen = false">Cancel</AppButton>
        <AppButton variant="primary" :loading="submitting" @click="onSubmit">Save</AppButton>
      </template>
    </AppModal>

    <AppModal :open="confirmOpen" title="Delete grade level?" @update:open="confirmOpen = $event">
      <ConfirmDialog
        :body="`This will permanently delete ${toDelete?.name ?? ''}.`"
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
useSeoMeta({ title: 'Grade levels' })

interface GradeLevelRow { id: string; name: string; sortOrder: number }
const columns: DataTableColumn[] = [
  { key: 'sortOrder', label: '#' },
  { key: 'name', label: 'Name' },
]

const { data, pending, refresh } = await useAsyncData<GradeLevelRow[]>('admin-grade-levels', () =>
  apiFetch<GradeLevelRow[]>('/api/academic/grade-levels'),
)
const rows = computed(() => data.value ?? [])

const modalOpen = ref(false)
const editing = ref<GradeLevelRow | null>(null)
const submitting = ref(false)
const formError = ref<string | null>(null)
const errors = reactive<Record<string, string | null>>({ name: null, sortOrder: null })
const form = reactive({ name: '', sortOrder: 1 })

const confirmOpen = ref(false)
const toDelete = ref<GradeLevelRow | null>(null)
const deleting = ref(false)

function openCreate() {
  editing.value = null
  form.name = ''; form.sortOrder = (rows.value.at(-1)?.sortOrder ?? 0) + 1
  errors.name = null; errors.sortOrder = null
  formError.value = null
  modalOpen.value = true
}
function openEdit(row: GradeLevelRow) {
  editing.value = row
  form.name = row.name
  form.sortOrder = row.sortOrder
  errors.name = null; errors.sortOrder = null
  formError.value = null
  modalOpen.value = true
}
function askDelete(row: GradeLevelRow) { toDelete.value = row; confirmOpen.value = true }

async function onSubmit() {
  errors.name = null; errors.sortOrder = null
  formError.value = null
  submitting.value = true
  try {
    if (editing.value) {
      await apiFetch(`/api/academic/grade-levels/${editing.value.id}`, { method: 'PATCH', body: form })
    } else {
      await apiFetch('/api/academic/grade-levels', { method: 'POST', body: form })
    }
    await refresh()
    setTimeout(() => (modalOpen.value = false), 200)
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) { errors.name = e.fieldErrors.name ?? null; errors.sortOrder = e.fieldErrors.sortOrder ?? null }
    if (!errors.name && !errors.sortOrder) formError.value = e?.message || 'Could not save grade level.'
  } finally {
    submitting.value = false
  }
}

async function onDelete() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await apiFetch(`/api/academic/grade-levels/${toDelete.value.id}`, { method: 'DELETE' })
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
.form { display: flex; flex-direction: column; gap: 1rem; }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

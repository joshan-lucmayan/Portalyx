<template>
  <div>
    <PageHeader title="Programs" description="Optional tracks (e.g. senior high school strands) used in the school.">
      <template #actions>
        <AppButton variant="primary" @click="openCreate">New program</AppButton>
      </template>
    </PageHeader>

    <div v-if="pending" class="loading-block">Loading…</div>
    <DataTable v-else :columns="columns" :rows="rows" :row-key="'id'">
      <template #actions="{ row }">
        <AppButton size="sm" variant="secondary" @click="openEdit(row as ProgramRow)">Edit</AppButton>
        <AppButton size="sm" variant="ghost" @click="askDelete(row as ProgramRow)">Delete</AppButton>
      </template>
      <template #empty>
        <EmptyState title="No programs yet" description="Optional. Use this to track SHS strands or college programs." />
      </template>
    </DataTable>

    <AppModal :open="modalOpen" :title="editing ? 'Edit program' : 'New program'" @update:open="modalOpen = $event">
      <form class="form" @submit.prevent="onSubmit">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <AppField v-model="form.code" label="Code" placeholder="STEM" class="sm:col-span-1" :error="errors.code" required />
          <AppField v-model="form.name" label="Name" placeholder="Science, Technology, Engineering, and Mathematics" class="sm:col-span-2" :error="errors.name" required />
        </div>
        <AppField v-model="form.description" label="Description (optional)" multiline :rows="3" :error="errors.description" />
        <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="modalOpen = false">Cancel</AppButton>
        <AppButton variant="primary" :loading="submitting" @click="onSubmit">Save</AppButton>
      </template>
    </AppModal>

    <AppModal :open="confirmOpen" title="Delete program?" @update:open="confirmOpen = $event">
      <ConfirmDialog
        :body="`This will permanently delete ${toDelete?.code ?? ''} - ${toDelete?.name ?? ''}.`"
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
useSeoMeta({ title: 'Programs' })

interface ProgramRow { id: string; code: string; name: string; description: string | null }
const columns: DataTableColumn[] = [
  { key: 'code', label: 'Code' },
  { key: 'name', label: 'Name' },
  { key: 'description', label: 'Description' },
]

const { data, pending, refresh } = await useAsyncData<ProgramRow[]>('admin-programs', () =>
  apiFetch<ProgramRow[]>('/api/academic/programs'),
)
const rows = computed(() => data.value ?? [])

const modalOpen = ref(false)
const editing = ref<ProgramRow | null>(null)
const submitting = ref(false)
const formError = ref<string | null>(null)
const errors = reactive<Record<string, string | null>>({ code: null, name: null, description: null })
const form = reactive({ code: '', name: '', description: '' })

const confirmOpen = ref(false)
const toDelete = ref<ProgramRow | null>(null)
const deleting = ref(false)

function openCreate() {
  editing.value = null
  form.code = ''; form.name = ''; form.description = ''
  errors.code = null; errors.name = null; errors.description = null
  formError.value = null
  modalOpen.value = true
}
function openEdit(row: ProgramRow) {
  editing.value = row
  form.code = row.code; form.name = row.name; form.description = row.description ?? ''
  errors.code = null; errors.name = null; errors.description = null
  formError.value = null
  modalOpen.value = true
}
function askDelete(row: ProgramRow) { toDelete.value = row; confirmOpen.value = true }

async function onSubmit() {
  errors.code = null; errors.name = null; errors.description = null
  formError.value = null
  submitting.value = true
  try {
    const body = { ...form, description: form.description || null }
    if (editing.value) {
      await apiFetch(`/api/academic/programs/${editing.value.id}`, { method: 'PATCH', body })
    } else {
      await apiFetch('/api/academic/programs', { method: 'POST', body })
    }
    await refresh()
    setTimeout(() => (modalOpen.value = false), 200)
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) { errors.code = e.fieldErrors.code ?? null; errors.name = e.fieldErrors.name ?? null; errors.description = e.fieldErrors.description ?? null }
    if (!Object.values(errors).some(Boolean)) formError.value = e?.message || 'Could not save program.'
  } finally {
    submitting.value = false
  }
}

async function onDelete() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await apiFetch(`/api/academic/programs/${toDelete.value.id}`, { method: 'DELETE' })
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

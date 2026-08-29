<template>
  <div>
    <PageHeader title="Subjects" description="Catalog subjects and link them to grade levels.">
      <template #actions>
        <AppButton variant="primary" @click="openCreate">New subject</AppButton>
      </template>
    </PageHeader>

    <div v-if="pending" class="loading-block">Loading…</div>
    <DataTable v-else :columns="columns" :rows="rows" :row-key="'id'">
      <template #cell-isActive="{ value }">
        <StatusBadge v-if="value" tone="success" label="Active" />
        <StatusBadge v-else tone="neutral" label="Inactive" />
      </template>
      <template #actions="{ row }">
        <AppButton size="sm" variant="secondary" @click="openEdit(row as SubjectRow)">Edit</AppButton>
        <AppButton size="sm" variant="ghost" @click="askDelete(row as SubjectRow)">Delete</AppButton>
      </template>
      <template #empty>
        <EmptyState title="No subjects yet" description="Add the subjects teachers will teach this school year." />
      </template>
    </DataTable>

    <AppModal :open="modalOpen" size="lg" :title="editing ? 'Edit subject' : 'New subject'" @update:open="modalOpen = $event">
      <form class="form" @submit.prevent="onSubmit">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <AppField v-model="form.code" label="Code" placeholder="MATH10" :error="errors.code" required />
          <AppField v-model="form.name" label="Name" placeholder="Mathematics" :error="errors.name" required />
        </div>
        <AppSelect
          v-model="form.gradeLevelId"
          label="Grade level (optional)"
          :options="gradeLevelOptions"
          placeholder="All grade levels"
          :error="errors.gradeLevelId"
        />
        <AppField v-model="form.description" label="Description (optional)" multiline :rows="3" :error="errors.description" />
        <label class="checkbox-row">
          <input type="checkbox" v-model="form.isActive" />
          <span>Active (visible to teachers when creating assignments)</span>
        </label>
        <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="modalOpen = false">Cancel</AppButton>
        <AppButton variant="primary" :loading="submitting" @click="onSubmit">Save</AppButton>
      </template>
    </AppModal>

    <AppModal :open="confirmOpen" title="Delete subject?" @update:open="confirmOpen = $event">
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
import { computed, onMounted, reactive, ref } from 'vue'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'
import DataTable, { type DataTableColumn } from '~/components/ui/DataTable.vue'

definePageMeta({ layout: 'app', middleware: ['auth', 'admin-only'] })
useSeoMeta({ title: 'Subjects' })

interface SubjectRow { id: string; code: string; name: string; description: string | null; gradeLevelId: string | null; gradeLevelName: string | null; isActive: boolean }

const columns: DataTableColumn[] = [
  { key: 'code', label: 'Code' },
  { key: 'name', label: 'Name' },
  { key: 'gradeLevelName', label: 'Grade level' },
  { key: 'isActive', label: 'Status' },
]

const gradeLevelOptions = ref<{ value: string; label: string }[]>([])
onMounted(async () => {
  try {
    const list = await apiFetch<{ id: string; name: string }[]>('/api/academic/grade-levels')
    gradeLevelOptions.value = list.map((g) => ({ value: g.id, label: g.name }))
  } catch {
    gradeLevelOptions.value = []
  }
})

const { data, pending, refresh } = await useAsyncData<SubjectRow[]>('admin-subjects', () =>
  apiFetch<SubjectRow[]>('/api/academic/subjects'),
)
const rows = computed(() => data.value ?? [])

const modalOpen = ref(false)
const editing = ref<SubjectRow | null>(null)
const submitting = ref(false)
const formError = ref<string | null>(null)
const errors = reactive<Record<string, string | null>>({ code: null, name: null, gradeLevelId: null, description: null })
const form = reactive({ code: '', name: '', gradeLevelId: '', description: '', isActive: true })

const confirmOpen = ref(false)
const toDelete = ref<SubjectRow | null>(null)
const deleting = ref(false)

function openCreate() {
  editing.value = null
  form.code = ''; form.name = ''; form.gradeLevelId = ''; form.description = ''; form.isActive = true
  errors.code = null; errors.name = null; errors.gradeLevelId = null; errors.description = null
  formError.value = null
  modalOpen.value = true
}
function openEdit(row: SubjectRow) {
  editing.value = row
  form.code = row.code; form.name = row.name
  form.gradeLevelId = row.gradeLevelId ?? ''
  form.description = row.description ?? ''
  form.isActive = row.isActive
  errors.code = null; errors.name = null; errors.gradeLevelId = null; errors.description = null
  formError.value = null
  modalOpen.value = true
}
function askDelete(row: SubjectRow) { toDelete.value = row; confirmOpen.value = true }

async function onSubmit() {
  errors.code = null; errors.name = null; errors.gradeLevelId = null; errors.description = null
  formError.value = null
  submitting.value = true
  try {
    const body = { ...form, gradeLevelId: form.gradeLevelId || null, description: form.description || null }
    if (editing.value) {
      await apiFetch(`/api/academic/subjects/${editing.value.id}`, { method: 'PATCH', body })
    } else {
      await apiFetch('/api/academic/subjects', { method: 'POST', body })
    }
    await refresh()
    setTimeout(() => (modalOpen.value = false), 200)
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) {
      errors.code = e.fieldErrors.code ?? null
      errors.name = e.fieldErrors.name ?? null
      errors.gradeLevelId = e.fieldErrors.gradeLevelId ?? null
      errors.description = e.fieldErrors.description ?? null
    }
    if (!Object.values(errors).some(Boolean)) formError.value = e?.message || 'Could not save subject.'
  } finally {
    submitting.value = false
  }
}

async function onDelete() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await apiFetch(`/api/academic/subjects/${toDelete.value.id}`, { method: 'DELETE' })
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
.checkbox-row { display: flex; align-items: center; gap: 0.5rem; font-size: 0.9375rem; color: var(--color-primary-800); }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

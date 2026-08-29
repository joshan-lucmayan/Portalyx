<template>
  <div>
    <PageHeader title="Announcement management" description="Create, publish, and archive announcements for your school.">
      <template #actions>
        <AppButton variant="primary" @click="openCreate">New announcement</AppButton>
      </template>
    </PageHeader>

    <div v-if="pending" class="loading-block">Loading…</div>
    <DataTable v-else :columns="columns" :rows="rows" :row-key="'id'">
      <template #cell-title="{ row }">
        <span class="ann-name">{{ (row as AnnouncementRow).title }}</span>
        <span class="ann-preview">{{ preview((row as AnnouncementRow).body) }}</span>
      </template>
      <template #cell-audience="{ row }">
        {{ formatAudience((row as AnnouncementRow).audience) }}
      </template>
      <template #cell-status="{ value }">
        <StatusBadge :tone="statusMeta(value as string).tone" :label="statusMeta(value as string).label" />
      </template>
      <template #cell-pinned="{ value }">
        <StatusBadge v-if="value" tone="accent" label="Pinned" />
        <span v-else class="muted">—</span>
      </template>
      <template #actions="{ row }">
        <AppButton
          v-if="(row as AnnouncementRow).status !== 'published'"
          size="sm" variant="primary"
          @click="transition(row as AnnouncementRow, 'published')"
        >Publish</AppButton>
        <AppButton
          v-if="(row as AnnouncementRow).status === 'published'"
          size="sm" variant="secondary"
          @click="transition(row as AnnouncementRow, 'archived')"
        >Archive</AppButton>
        <AppButton size="sm" variant="secondary" @click="openEdit(row as AnnouncementRow)">Edit</AppButton>
        <AppButton size="sm" variant="ghost" @click="askDelete(row as AnnouncementRow)">Delete</AppButton>
      </template>
      <template #empty>
        <EmptyState title="No announcements yet" description="Create your first announcement to keep the school informed." />
      </template>
    </DataTable>

    <AppModal :open="modalOpen" size="lg" :title="editing ? 'Edit announcement' : 'New announcement'" @update:open="modalOpen = $event">
      <form class="form" @submit.prevent="onSubmit">
        <AppField v-model="form.title" label="Title" placeholder="Enrollment for SY 2026-2027 is open" :error="errors.title" required />
        <AppField v-model="form.body" label="Body" multiline :rows="6" :error="errors.body" required />
        <div class="audience-grid">
          <label v-for="opt in audienceOptions" :key="opt.value" class="audience-check">
            <input type="checkbox" :checked="form.audience.includes(opt.value)" @change="toggleAudience(opt.value, ($event.target as HTMLInputElement).checked)" />
            <span>{{ opt.label }}</span>
          </label>
        </div>
        <p v-if="errors.audience" class="field-error">{{ errors.audience }}</p>
        <AppField v-model="form.expiresAt" label="Expires on (optional)" type="date" :error="errors.expiresAt" />
        <label v-if="!editing" class="checkbox-row">
          <input v-model="form.publishNow" type="checkbox" />
          <span>Publish immediately</span>
        </label>
        <label class="checkbox-row">
          <input v-model="form.pinned" type="checkbox" />
          <span>Pin to top</span>
        </label>
        <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="modalOpen = false">Cancel</AppButton>
        <AppButton variant="primary" :loading="submitting" @click="onSubmit">Save</AppButton>
      </template>
    </AppModal>

    <AppModal :open="confirmOpen" title="Delete announcement?" @update:open="confirmOpen = $event">
      <ConfirmDialog
        :body="`This will permanently delete '${toDelete?.title ?? ''}'.`"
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
import { statusMeta } from '~/utils/status'
import DataTable, { type DataTableColumn } from '~/components/ui/DataTable.vue'

definePageMeta({ layout: 'app', middleware: ['auth', 'admin-only'] })
useSeoMeta({ title: 'Announcement management' })

interface AnnouncementRow {
  id: string
  title: string
  body: string
  audience: string[]
  status: string
  pinned: boolean
  publishedAt: string | null
  expiresAt: string | null
  authorName: string | null
  createdAt: string
}

const columns: DataTableColumn[] = [
  { key: 'title', label: 'Announcement' },
  { key: 'audience', label: 'Audience' },
  { key: 'status', label: 'Status' },
  { key: 'pinned', label: 'Pin' },
]

const { data, pending, refresh } = await useAsyncData<AnnouncementRow[]>('admin-announcements', () =>
  apiFetch<AnnouncementRow[]>('/api/announcements'),
)
const rows = computed(() => data.value ?? [])

const audienceOptions = [
  { value: 'all', label: 'Everyone' },
  { value: 'student', label: 'Students' },
  { value: 'teacher', label: 'Teachers' },
  { value: 'registrar', label: 'Registrars' },
  { value: 'admin', label: 'Administrators' },
]

const modalOpen = ref(false)
const editing = ref<AnnouncementRow | null>(null)
const submitting = ref(false)
const formError = ref<string | null>(null)
const errors = reactive<Record<string, string | null>>({ title: null, body: null, audience: null, expiresAt: null })
const form = reactive({ title: '', body: '', audience: ['all'] as string[], expiresAt: '', publishNow: false, pinned: false })

const confirmOpen = ref(false)
const toDelete = ref<AnnouncementRow | null>(null)
const deleting = ref(false)

function openCreate() {
  editing.value = null
  form.title = ''
  form.body = ''
  form.audience = ['all']
  form.expiresAt = ''
  form.publishNow = false
  form.pinned = false
  Object.keys(errors).forEach((k) => (errors[k as keyof typeof errors] = null))
  formError.value = null
  modalOpen.value = true
}

function openEdit(row: AnnouncementRow) {
  editing.value = row
  form.title = row.title
  form.body = row.body
  form.audience = [...(row.audience ?? [])]
  form.expiresAt = row.expiresAt ? row.expiresAt.slice(0, 10) : ''
  form.publishNow = false
  form.pinned = row.pinned
  Object.keys(errors).forEach((k) => (errors[k as keyof typeof errors] = null))
  formError.value = null
  modalOpen.value = true
}

function toggleAudience(value: string, checked: boolean) {
  if (checked) {
    if (value === 'all') {
      form.audience = ['all']
    } else {
      form.audience = [...form.audience.filter((a) => a !== 'all'), value]
    }
  } else {
    form.audience = form.audience.filter((a) => a !== value)
  }
}

function askDelete(row: AnnouncementRow) {
  toDelete.value = row
  confirmOpen.value = true
}

async function onSubmit() {
  Object.keys(errors).forEach((k) => (errors[k as keyof typeof errors] = null))
  formError.value = null
  if (form.audience.length === 0) {
    errors.audience = 'Select at least one audience.'
    return
  }
  submitting.value = true
  try {
    const audience = form.audience.includes('all') ? ['all'] : form.audience
    if (editing.value) {
      await apiFetch(`/api/announcements/${editing.value.id}`, {
        method: 'PATCH',
        body: {
          title: form.title,
          body: form.body,
          audience,
          pinned: form.pinned,
          expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null,
        },
      })
    } else {
      await apiFetch('/api/announcements', {
        method: 'POST',
        body: {
          title: form.title,
          body: form.body,
          audience,
          pinned: form.pinned,
          publishNow: form.publishNow,
          expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null,
        },
      })
    }
    await refresh()
    modalOpen.value = false
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) {
      for (const [k, v] of Object.entries(e.fieldErrors)) errors[k] = v
    }
    if (!Object.values(errors).some(Boolean)) formError.value = e?.message || 'Could not save the announcement.'
  } finally {
    submitting.value = false
  }
}

async function transition(row: AnnouncementRow, toStatus: 'published' | 'archived') {
  formError.value = null
  try {
    await apiFetch(`/api/announcements/${row.id}/transition`, { method: 'POST', body: { toStatus } })
    await refresh()
  } catch (err: unknown) {
    const e = err as { message?: string }
    formError.value = e?.message || 'Could not update the announcement.'
  }
}

async function onDelete() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await apiFetch(`/api/announcements/${toDelete.value.id}`, { method: 'DELETE' })
    confirmOpen.value = false
    await refresh()
  } catch (err: unknown) {
    const e = err as { message?: string }
    formError.value = e?.message || 'Could not delete.'
  } finally {
    deleting.value = false
  }
}

function formatAudience(audience: string[] | null): string {
  if (!audience || audience.length === 0) return '—'
  if (audience.includes('all')) return 'Everyone'
  return audience.map((a) => a.charAt(0).toUpperCase() + a.slice(1)).join(', ')
}

function preview(body: string): string {
  return body.length > 90 ? `${body.slice(0, 90)}…` : body
}
</script>

<style scoped>
.ann-name { display: block; font-weight: 500; color: var(--color-primary-900); }
.ann-preview { display: block; font-size: 0.8125rem; color: var(--color-primary-500); }
.form { display: flex; flex-direction: column; gap: 1rem; }
.audience-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.5rem; }
@media (min-width: 640px) { .audience-grid { grid-template-columns: repeat(3, 1fr); } }
.audience-check { display: flex; align-items: center; gap: 0.5rem; font-size: 0.9375rem; color: var(--color-primary-800); }
.checkbox-row { display: flex; align-items: center; gap: 0.5rem; font-size: 0.9375rem; color: var(--color-primary-800); }
.field-error { color: var(--color-danger); font-size: 0.875rem; }
.muted { color: var(--color-primary-500); }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

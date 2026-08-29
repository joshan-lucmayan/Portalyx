<template>
  <div>
    <div class="back-link">
      <NuxtLink to="/dashboard/admin/enrollments">← All enrollments</NuxtLink>
    </div>

    <div v-if="pending" class="loading-block">Loading…</div>
    <template v-else-if="enrollment">
      <PageHeader :title="enrollment.studentName" :description="enrollment.studentEmail">
        <template #actions>
          <StatusBadge :tone="statusMeta(enrollment.status).tone" :label="statusMeta(enrollment.status).label" />
        </template>
      </PageHeader>

      <div class="review-grid">
        <div class="review-col">
          <AppCard title="Enrollment details">
            <dl class="defs">
              <div><dt>Student</dt><dd>{{ enrollment.studentName }}</dd></div>
              <div><dt>Student number</dt><dd>{{ enrollment.studentNumber || '—' }}</dd></div>
              <div><dt>Academic year</dt><dd>{{ enrollment.academicYearName }}</dd></div>
              <div><dt>Grade level</dt><dd>{{ enrollment.gradeLevelName }}</dd></div>
              <div><dt>Section</dt><dd>{{ enrollment.sectionName || 'Not assigned' }}</dd></div>
              <div><dt>Enrolled at</dt><dd>{{ enrollment.enrolledAt ? formatDate(enrollment.enrolledAt) : '—' }}</dd></div>
              <div><dt>Completed at</dt><dd>{{ enrollment.completedAt ? formatDate(enrollment.completedAt) : '—' }}</dd></div>
            </dl>
          </AppCard>

          <AppCard title="History" class="mt-3">
            <ol v-if="enrollment.events.length" class="history">
              <li v-for="h in enrollment.events" :key="h.id" class="history__item">
                <div class="history__head">
                  <span class="history__action">
                    <span v-if="h.fromStatus">{{ statusMeta(h.fromStatus).label }} →</span>
                    {{ statusMeta(h.toStatus).label }}
                  </span>
                  <span class="history__meta">{{ h.actorName || 'System' }} · {{ formatDateTime(h.createdAt) }}</span>
                </div>
                <p v-if="h.note" class="history__note">{{ h.note }}</p>
              </li>
            </ol>
            <p v-else class="muted">No history yet.</p>
          </AppCard>
        </div>

        <div class="review-col">
          <AppCard title="Manage enrollment" description="Advance the student through the enrollment workflow.">
            <AppSelect v-model="sectionId" label="Section" :options="sectionOptions" placeholder="No section assigned" />
            <div class="actions mt-3">
              <AppButton variant="primary" :disabled="!can('under_review')" @click="act('under_review')">Mark under review</AppButton>
              <AppButton variant="secondary" :disabled="!can('approved')" @click="act('approved')">Approve</AppButton>
              <AppButton variant="accent" :disabled="!can('enrolled')" @click="act('enrolled')">Enroll</AppButton>
              <AppButton variant="danger" :disabled="!can('rejected')" @click="act('rejected')">Reject</AppButton>
              <AppButton variant="ghost" :disabled="!can('cancelled')" @click="act('cancelled')">Cancel</AppButton>
              <AppButton variant="accent" :disabled="!can('completed')" @click="act('completed')">Complete</AppButton>
            </div>
            <AppAlert v-if="formError" variant="error" class="mt-3">{{ formError }}</AppAlert>
          </AppCard>

          <AppCard v-if="actionForm" class="mt-3" :title="actionForm.title" :description="actionForm.description">
            <form class="form" @submit.prevent="submitAction">
              <AppField v-model="note" label="Note (optional)" multiline :rows="3" :error="errors.note" />
              <AppAlert v-if="actionForm.warn" variant="warning" class="mt-2">{{ actionForm.warn }}</AppAlert>
              <div class="form-actions">
                <AppButton variant="secondary" @click="cancelAction">Cancel</AppButton>
                <AppButton :variant="actionForm.variant" :loading="submitting" @click="submitAction">{{ actionForm.confirmLabel }}</AppButton>
              </div>
            </form>
          </AppCard>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'
import { statusMeta } from '~/utils/status'

definePageMeta({ layout: 'app', middleware: ['auth', 'staff-only'] })
useSeoMeta({ title: 'Manage enrollment' })

const route = useRoute()
const id = computed(() => String(route.params.id))

interface Enrollment {
  id: string
  studentName: string
  studentEmail: string
  studentNumber: string | null
  status: string
  academicYearId: string
  academicYearName: string | null
  gradeLevelName: string | null
  sectionId: string | null
  sectionName: string | null
  enrolledAt: string | null
  completedAt: string | null
  events: { id: string; fromStatus: string | null; toStatus: string; note: string | null; actorName: string | null; createdAt: string }[]
}
interface SectionOption { id: string; name: string; academicYearId: string; gradeLevelName: string | null }

const { data: enrollment, pending, refresh } = await useAsyncData<Enrollment | null>(`enrollment-${id.value}`, () =>
  apiFetch<Enrollment>(`/api/enrollments/${id.value}`),
)

const sectionOptions = ref<{ value: string; label: string }[]>([])
const sectionId = ref('')
const sectionHas = computed(() => !!sectionId.value)

onMounted(async () => {
  try {
    const sections = await apiFetch<SectionOption[]>('/api/academic/sections')
    sectionOptions.value = sections
      .filter((s) => !enrollment.value || s.academicYearId === enrollment.value?.academicYearId)
      .map((s) => ({ value: s.id, label: `${s.gradeLevelName ?? '—'} · ${s.name}` }))
    sectionId.value = enrollment.value?.sectionId ?? ''
  } catch {
    sectionOptions.value = []
  }
})

type ActionKind = 'under_review' | 'approved' | 'enrolled' | 'rejected' | 'cancelled' | 'completed'

function can(action: ActionKind): boolean {
  if (!enrollment.value) return false
  const s = enrollment.value.status
  if (action === 'under_review') return ['pending'].includes(s)
  if (action === 'approved') return ['pending', 'under_review'].includes(s)
  if (action === 'enrolled') return ['pending', 'under_review', 'approved'].includes(s)
  if (action === 'rejected') return ['pending', 'under_review', 'approved'].includes(s)
  if (action === 'cancelled') return ['pending', 'under_review', 'approved', 'enrolled'].includes(s)
  if (action === 'completed') return ['enrolled'].includes(s)
  return false
}

const LABELS: Record<ActionKind, string> = {
  under_review: 'Mark under review',
  approved: 'Approve',
  enrolled: 'Enroll',
  rejected: 'Reject',
  cancelled: 'Cancel',
  completed: 'Complete',
}

const actionForm = ref<{ action: ActionKind; title: string; description: string; confirmLabel: string; variant: 'primary' | 'secondary' | 'accent' | 'danger' | 'ghost'; warn: string | null } | null>(null)
const note = ref('')
const errors = reactive<Record<string, string | null>>({ note: null })
const formError = ref<string | null>(null)
const submitting = ref(false)

function act(action: ActionKind) {
  const warns: Partial<Record<ActionKind, string | null>> = {
    enrolled: sectionHas.value ? null : 'No section is assigned. The student will be marked enrolled without a section.',
    rejected: 'This action is irreversible. The student will need a new enrollment.',
    cancelled: 'This action is irreversible.',
    completed: 'Marks the student as completed for this academic year.',
  }
  actionForm.value = {
    action,
    title: LABELS[action],
    description: `Confirm the enrollment status change to "${LABELS[action]}".`,
    confirmLabel: LABELS[action],
    variant: action === 'rejected' || action === 'cancelled' ? 'danger' : action === 'enrolled' || action === 'completed' ? 'accent' : 'primary',
    warn: warns[action] ?? null,
  }
  note.value = ''
  formError.value = null
}

function cancelAction() {
  actionForm.value = null
  note.value = ''
}

async function submitAction() {
  if (!actionForm.value || !enrollment.value) return
  errors.note = null
  formError.value = null
  if (actionForm.value.action === 'enrolled' && !sectionId.value) {
    // allowed, but warn
  }
  submitting.value = true
  try {
    await apiFetch(`/api/enrollments/${id.value}/transition`, {
      method: 'POST',
      body: {
        toStatus: actionForm.value.action,
        note: note.value.trim() || null,
        sectionId: actionForm.value.action === 'enrolled' ? (sectionId.value || null) : undefined,
      },
    })
    cancelAction()
    await refresh()
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) errors.note = e.fieldErrors.note ?? null
    if (!errors.note) formError.value = e?.message || 'Could not update the enrollment.'
  } finally {
    submitting.value = false
  }
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}
function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
</script>

<style scoped>
.back-link { margin-bottom: 0.5rem; font-size: 0.875rem; }
.back-link a { color: var(--color-primary-700); }
.review-grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
@media (min-width: 1024px) { .review-grid { grid-template-columns: 1.4fr 1fr; } }
.mt-3 { margin-top: 0.75rem; }
.mt-2 { margin-top: 0.5rem; }
.defs { display: flex; flex-direction: column; gap: 0.625rem; }
.defs > div { display: flex; justify-content: space-between; gap: 1rem; padding-bottom: 0.5rem; border-bottom: 1px dashed var(--color-border); }
.defs > div:last-child { border-bottom: 0; padding-bottom: 0; }
.defs dt { color: var(--color-primary-500); }
.defs dd { color: var(--color-primary-900); font-weight: 500; text-align: right; }
.history { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.875rem; }
.history__item { position: relative; padding-left: 1.25rem; }
.history__item::before { content: ''; position: absolute; left: 0.4rem; top: 0.5rem; width: 0.5rem; height: 0.5rem; border-radius: 9999px; background: var(--color-primary-500); }
.history__head { display: flex; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; }
.history__action { font-weight: 500; color: var(--color-primary-900); }
.history__meta { font-size: 0.8125rem; color: var(--color-primary-500); }
.history__note { margin-top: 0.25rem; font-size: 0.9375rem; color: var(--color-primary-700); }
.actions { display: flex; flex-direction: column; gap: 0.5rem; }
.form { display: flex; flex-direction: column; gap: 1rem; }
.form-actions { display: flex; gap: 0.5rem; justify-content: flex-end; }
.muted { color: var(--color-primary-500); font-size: 0.875rem; }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

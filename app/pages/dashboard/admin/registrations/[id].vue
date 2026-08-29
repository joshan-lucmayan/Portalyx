<template>
  <div>
    <div class="back-link">
      <NuxtLink to="/dashboard/admin/registrations">← All applications</NuxtLink>
    </div>

    <div v-if="pending" class="loading-block">Loading…</div>
    <template v-else-if="application">
      <PageHeader :title="application.applicantName" :description="application.applicantEmail">
        <template #actions>
          <StatusBadge :tone="statusMeta(application.status).tone" :label="statusMeta(application.status).label" />
        </template>
      </PageHeader>

      <div class="review-grid">
        <div class="review-col">
          <AppCard title="Applicant information">
            <dl class="defs">
              <div><dt>Name</dt><dd>{{ application.applicantName }}</dd></div>
              <div><dt>Email</dt><dd>{{ application.applicantEmail }}</dd></div>
              <div v-if="application.profile?.dateOfBirth"><dt>Date of birth</dt><dd>{{ formatDate(application.profile.dateOfBirth) }}</dd></div>
              <div v-if="application.profile?.contactNumber"><dt>Contact</dt><dd>{{ application.profile.contactNumber }}</dd></div>
              <div v-if="application.profile?.address"><dt>Address</dt><dd>{{ application.profile.address }}</dd></div>
              <div><dt>Academic year</dt><dd>{{ application.academicYearName }}</dd></div>
              <div><dt>Intended grade</dt><dd>{{ application.intendedGradeLevelName || '—' }}</dd></div>
              <div v-if="application.profile?.studentNumber"><dt>Student number</dt><dd>{{ application.profile.studentNumber }}</dd></div>
            </dl>
          </AppCard>

          <AppCard title="Application history" class="mt-3">
            <ol v-if="application.history.length" class="history">
              <li v-for="h in application.history" :key="h.id" class="history__item">
                <div class="history__head">
                  <span class="history__action">
                    <span v-if="h.fromStatus">{{ statusMeta(h.fromStatus).label }} →</span>
                    {{ statusMeta(h.toStatus).label }}
                  </span>
                  <span class="history__meta">
                    {{ h.actorName || 'System' }} · {{ formatDateTime(h.createdAt) }}
                  </span>
                </div>
                <p v-if="h.note" class="history__note">{{ h.note }}</p>
              </li>
            </ol>
            <p v-else class="muted">No history yet.</p>
          </AppCard>
        </div>

        <div class="review-col">
          <AppCard title="Take action" description="Record a decision on this application.">
            <div class="actions">
              <AppButton variant="primary" :disabled="!can('under_review')" @click="act('under_review', 'Mark as under review')">Mark under review</AppButton>
              <AppButton variant="secondary" :disabled="!can('needs_information')" @click="openNeedsInfo">Request more information</AppButton>
              <AppButton variant="accent" :disabled="!can('approved')" @click="openApprove">Approve</AppButton>
              <AppButton variant="danger" :disabled="!can('rejected')" @click="openReject">Reject</AppButton>
            </div>
            <AppAlert v-if="formError" variant="error" class="mt-3">{{ formError }}</AppAlert>
          </AppCard>

          <AppCard v-if="decisionForm" class="mt-3" :title="decisionForm.title" :description="decisionForm.description">
            <form class="form" @submit.prevent="submitDecision">
              <AppField v-if="decisionForm.needsNote" v-model="decisionNote" label="Note to applicant" multiline :rows="4" :error="errors.note" required />
              <AppField v-else v-model="decisionNote" label="Note (optional)" multiline :rows="3" :error="errors.note" />
              <AppField v-if="decisionForm.canAssignNumber" v-model="assignedStudentNumber" label="Assign student number (optional)" placeholder="e.g. 2026-0001" :error="errors.assignedStudentNumber" />
              <AppSelect
                v-if="decisionForm.canChangeGrade"
                v-model="formGradeId"
                label="Intended grade level"
                :options="gradeLevelOptions"
                placeholder="Select grade"
              />
              <AppAlert v-if="formError" variant="error">{{ formError }}</AppAlert>
              <div class="form-actions">
                <AppButton variant="secondary" @click="cancelDecision">Cancel</AppButton>
                <AppButton :variant="decisionForm.variant" :loading="submitting" @click="submitDecision">{{ decisionForm.confirmLabel }}</AppButton>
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
useSeoMeta({ title: 'Review application' })

const route = useRoute()
const id = computed(() => String(route.params.id))

interface Application {
  id: string
  userId: string
  applicantName: string
  applicantEmail: string
  status: string
  academicYearName: string | null
  intendedGradeLevelName: string | null
  profile: { studentNumber: string | null; dateOfBirth: string | null; contactNumber: string | null; address: string | null } | null
  history: { id: string; fromStatus: string | null; toStatus: string; note: string | null; actorName: string | null; createdAt: string }[]
}

const { data: application, pending, refresh } = await useAsyncData<Application | null>(`application-${id.value}`, () =>
  apiFetch<Application>(`/api/registrations/${id.value}`),
)

type ActionKind = 'under_review' | 'needs_information' | 'approved' | 'rejected'

function can(action: ActionKind): boolean {
  if (!application.value) return false
  const s = application.value.status
  if (action === 'under_review') return ['submitted', 'needs_information'].includes(s)
  if (action === 'needs_information') return ['submitted', 'under_review'].includes(s)
  if (action === 'approved') return ['submitted', 'under_review', 'needs_information'].includes(s)
  if (action === 'rejected') return ['submitted', 'under_review', 'needs_information', 'approved'].includes(s)
  return false
}

interface DecisionForm {
  title: string
  description: string
  action: ActionKind
  needsNote: boolean
  canAssignNumber: boolean
  canChangeGrade: boolean
  confirmLabel: string
  variant: 'primary' | 'accent' | 'danger'
}

const decisionForm = ref<DecisionForm | null>(null)
const formGradeId = ref('')
const decisionNote = ref('')
const assignedStudentNumber = ref('')
const errors = reactive<Record<string, string | null>>({ note: null, assignedStudentNumber: null })
const formError = ref<string | null>(null)
const submitting = ref(false)
const gradeLevelOptions = ref<{ value: string; label: string }[]>([])

function act(action: ActionKind, _label: string) {
  if (action === 'under_review') {
    decisionForm.value = { title: 'Mark under review', description: 'Records that you are working on this application.', action, needsNote: false, canAssignNumber: false, canChangeGrade: false, confirmLabel: 'Mark under review', variant: 'primary' }
    decisionNote.value = ''
    formError.value = null
  }
}
function openNeedsInfo() {
  decisionForm.value = { title: 'Request more information', description: 'The applicant will see your note and can update their application.', action: 'needs_information', needsNote: true, canAssignNumber: false, canChangeGrade: false, confirmLabel: 'Send request', variant: 'primary' }
  decisionNote.value = ''
  formError.value = null
}
function openApprove() {
  decisionForm.value = { title: 'Approve application', description: 'The applicant is admitted for this academic year. You can assign a student number now or later.', action: 'approved', needsNote: false, canAssignNumber: true, canChangeGrade: true, confirmLabel: 'Approve', variant: 'accent' }
  decisionNote.value = ''
  formError.value = null
}
function openReject() {
  decisionForm.value = { title: 'Reject application', description: 'The applicant will be informed of this decision. Optionally include a reason.', action: 'rejected', needsNote: false, canAssignNumber: false, canChangeGrade: false, confirmLabel: 'Reject', variant: 'danger' }
  decisionNote.value = ''
  formError.value = null
}
function cancelDecision() {
  decisionForm.value = null
  decisionNote.value = ''
  assignedStudentNumber.value = ''
  formError.value = null
}

async function submitDecision() {
  if (!decisionForm.value) return
  errors.note = null
  errors.assignedStudentNumber = null
  formError.value = null
  if (decisionForm.value.needsNote && !decisionNote.value.trim()) {
    errors.note = 'A note is required.'
    return
  }
  submitting.value = true
  try {
    await apiFetch(`/api/registrations/${id.value}/transition`, {
      method: 'POST',
      body: {
        toStatus: decisionForm.value.action,
        note: decisionNote.value.trim() || null,
        assignedStudentNumber: assignedStudentNumber.value.trim() || null,
        intendedGradeLevelId: decisionForm.value.canChangeGrade ? (formGradeId.value || null) : undefined,
      },
    })
    cancelDecision()
    await refresh()
  } catch (err: unknown) {
    const e = err as { fieldErrors?: Record<string, string>; message?: string }
    if (e?.fieldErrors) {
      errors.note = e.fieldErrors.note ?? null
      errors.assignedStudentNumber = e.fieldErrors.assignedStudentNumber ?? null
    }
    if (!errors.note && !errors.assignedStudentNumber) {
      formError.value = e?.message || 'Could not save the decision.'
    }
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  try {
    const list = await apiFetch<{ id: string; name: string }[]>('/api/academic/grade-levels')
    gradeLevelOptions.value = list.map((g) => ({ value: g.id, label: g.name }))
  } catch { gradeLevelOptions.value = [] }
  if (application.value?.intendedGradeLevelName) {
    const match = gradeLevelOptions.value.find((g) => g.label === application.value?.intendedGradeLevelName)
    if (match) formGradeId.value = match.value
  }
})

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}
function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
</script>

<style scoped>
.back-link { margin-bottom: 0.5rem; font-size: 0.875rem; }
.back-link a { color: var(--color-primary-700); }
.review-grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
@media (min-width: 1024px) { .review-grid { grid-template-columns: 1.4fr 1fr; } }
.mt-3 { margin-top: 0.75rem; }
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

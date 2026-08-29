<template>
  <div>
    <PageHeader title="Your registration" description="Submit and track your application for the current school year." />

    <div v-if="pending" class="loading-block">Loading…</div>
    <template v-else>
      <AppCard v-if="current" :title="`Application for ${current.academicYearName || ''}`">
        <div class="status-row">
          <div>
            <p class="muted">Status</p>
            <StatusBadge :tone="statusMeta(current.status).tone" :label="statusMeta(current.status).label" />
          </div>
          <div v-if="current.intendedGradeLevelName">
            <p class="muted">Intended grade</p>
            <p class="strong">{{ current.intendedGradeLevelName }}</p>
          </div>
          <div v-if="current.submittedAt">
            <p class="muted">Submitted</p>
            <p class="strong">{{ formatDate(current.submittedAt) }}</p>
          </div>
        </div>
        <div v-if="current.reviewNote" class="note">
          <p class="muted">Latest note from the school office</p>
          <p>{{ current.reviewNote }}</p>
        </div>
        <div class="actions">
          <AppButton v-if="canWithdraw" variant="secondary" :loading="withdrawing" @click="onWithdraw">Withdraw application</AppButton>
        </div>
      </AppCard>

      <AppCard v-else class="mt-3" title="No application yet" description="Submit a new application to start the registration process.">
        <AppButton variant="primary" :to="`/dashboard/enroll/new`">Start a new application</AppButton>
      </AppCard>

      <AppCard v-if="enrollment" class="mt-3" title="Enrollment" description="Your official enrollment for this school year.">
        <div class="status-row">
          <div>
            <p class="muted">Status</p>
            <StatusBadge :tone="statusMeta(enrollment.status).tone" :label="statusMeta(enrollment.status).label" />
          </div>
          <div v-if="enrollment.gradeLevelName">
            <p class="muted">Grade level</p>
            <p class="strong">{{ enrollment.gradeLevelName }}</p>
          </div>
          <div v-if="enrollment.sectionName">
            <p class="muted">Section</p>
            <p class="strong">{{ enrollment.sectionName }}</p>
          </div>
        </div>
      </AppCard>
      <AppCard v-else-if="current" class="mt-3" title="No enrollment yet" description="Once your application is approved, the school office will create your enrollment record.">
        <p class="muted">Your enrollment status will appear here.</p>
      </AppCard>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'
import { statusMeta } from '~/utils/status'

definePageMeta({ layout: 'app', middleware: 'auth' })
useSeoMeta({ title: 'Registration' })

interface MyApplication {
  id: string
  status: string
  academicYearName: string | null
  intendedGradeLevelName: string | null
  submittedAt: string | null
  reviewedAt: string | null
  reviewNote: string | null
}
interface MyEnrollment {
  id: string
  status: string
  academicYearName: string | null
  gradeLevelName: string | null
  sectionName: string | null
  enrolledAt: string | null
  completedAt: string | null
}

const { data, pending, refresh } = await useAsyncData<MyApplication[]>('my-applications', () =>
  apiFetch<MyApplication[]>('/api/me/applications'),
)

const { data: enrollments } = await useAsyncData<MyEnrollment[]>('my-enrollments', () =>
  apiFetch<MyEnrollment[]>('/api/me/enrollments'),
)

const current = computed(() => data.value?.[0] ?? null)
const enrollment = computed(() => enrollments.value?.find((e) => ['pending', 'under_review', 'approved', 'enrolled'].includes(e.status)) ?? enrollments.value?.[0] ?? null)
const canWithdraw = computed(() => current.value && ['submitted', 'under_review', 'needs_information'].includes(current.value.status))
const withdrawing = ref(false)

async function onWithdraw() {
  if (!current.value) return
  if (!confirm('Withdraw this application? This cannot be undone.')) return
  withdrawing.value = true
  try {
    await apiFetch(`/api/registrations/${current.value.id}/transition`, {
      method: 'POST',
      body: { toStatus: 'withdrawn' },
    })
    await refresh()
  } catch (err: unknown) {
    const e = err as { message?: string }
    alert(e?.message || 'Could not withdraw.')
  } finally {
    withdrawing.value = false
  }
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}
</script>

<style scoped>
.mt-3 { margin-top: 0.75rem; }
.status-row { display: grid; grid-template-columns: 1fr; gap: 0.75rem; }
@media (min-width: 640px) { .status-row { grid-template-columns: repeat(3, 1fr); } }
.muted { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--color-primary-500); margin-bottom: 0.25rem; }
.strong { font-weight: 600; color: var(--color-primary-900); }
.note { margin-top: 0.875rem; background: var(--color-warning-soft); border: 1px solid #fde68a; border-radius: 0.5rem; padding: 0.75rem 0.875rem; color: #78350f; }
.note p:not(.muted) { font-size: 0.9375rem; }
.actions { margin-top: 0.875rem; display: flex; gap: 0.5rem; }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

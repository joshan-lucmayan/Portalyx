<template>
  <div>
    <PageHeader
      :title="`Welcome, ${firstName}`"
      :description="today"
    />

    <div v-if="pending" class="loading-grid">
      <div v-for="i in 3" :key="i" class="loading-card" />
    </div>

    <template v-else-if="overview">
      <div class="dash-grid">
        <AppCard title="Your account" description="Account details at a glance.">
          <dl class="defs">
            <div><dt>Name</dt><dd>{{ overview.user.fullName }}</dd></div>
            <div><dt>Email</dt><dd>{{ overview.user.email }}</dd></div>
            <div><dt>Roles</dt><dd>
              <span v-for="r in overview.user.roles" :key="r" class="role-pill">{{ roleLabel(r) }}</span>
            </dd></div>
            <div><dt>Status</dt><dd>
              <StatusBadge :tone="statusMeta(overview.user.status).tone" :label="statusMeta(overview.user.status).label" />
            </dd></div>
            <div>
              <dt>Email verification</dt>
              <dd>
                <StatusBadge v-if="overview.user.emailVerified" tone="success" label="Verified" />
                <StatusBadge v-else tone="warning" label="Not verified" />
              </dd>
            </div>
          </dl>
        </AppCard>

        <AppCard
          v-if="isStudent"
          title="Application status"
          description="Your registration with the school."
        >
          <div v-if="overview.application">
            <p class="row">
              <span class="muted">Current school year</span>
              <span class="strong">{{ overview.application.academicYearName || '—' }}</span>
            </p>
            <p class="row">
              <span class="muted">Intended grade level</span>
              <span class="strong">{{ overview.application.intendedGradeLevelName || '—' }}</span>
            </p>
            <p class="row">
              <span class="muted">Status</span>
              <StatusBadge :tone="statusMeta(overview.application.status).tone" :label="statusMeta(overview.application.status).label" />
            </p>
            <p v-if="overview.application.reviewNote" class="review-note">
              <span class="muted">Registrar note</span>
              <span>{{ overview.application.reviewNote }}</span>
            </p>
            <div class="card-actions">
              <AppButton size="sm" variant="secondary" to="/dashboard/enroll">Manage registration</AppButton>
            </div>
          </div>
          <template v-else>
            <EmptyState
              title="No application on file"
              description="Submit an application to start the registration process."
            />
            <div class="card-actions">
              <AppButton size="sm" variant="primary" to="/dashboard/enroll/new">Start application</AppButton>
            </div>
          </template>
        </AppCard>

        <AppCard
          v-if="isStudent"
          title="Enrollment & grades"
          description="Where you stand this school year."
        >
          <template v-if="enrollment">
            <p class="row">
              <span class="muted">Enrollment</span>
              <StatusBadge :tone="statusMeta(enrollment.status).tone" :label="statusMeta(enrollment.status).label" />
            </p>
            <p class="row">
              <span class="muted">Grade & section</span>
              <span class="strong">{{ enrollment.gradeLevelName ?? '—' }} · {{ enrollment.sectionName ?? 'Not assigned' }}</span>
            </p>
          </template>
          <p v-else class="muted">No enrollment record yet. The school office creates this once your application is approved.</p>
          <p class="row mt-2">
            <span class="muted">Released grades</span>
            <span class="strong">{{ gradeCount }}</span>
          </p>
          <div class="card-actions">
            <AppButton size="sm" variant="secondary" to="/dashboard/grades">View my grades</AppButton>
          </div>
        </AppCard>

        <AppCard
          v-if="isTeacher"
          title="Teaching assignments"
          description="Your class and subject assignments."
        >
          <template v-if="assignments.length">
            <p class="row" v-for="a in assignments.slice(0, 4)" :key="a.id">
              <span class="strong">{{ a.subjectCode }} — {{ a.subjectName }}</span>
              <span class="muted">{{ a.gradeLevelName ?? '—' }} · {{ a.sectionName ?? '—' }}</span>
            </p>
            <p v-if="assignments.length > 4" class="muted">and {{ assignments.length - 4 }} more…</p>
          </template>
          <EmptyState
            v-else
            title="No assignments yet"
            description="The administration will assign your classes here as the school year is set up."
          />
          <p class="row mt-2">
            <span class="muted">Grade sheets needing action</span>
            <span class="strong">{{ sheetsNeedingAction }}</span>
          </p>
          <div class="card-actions">
            <AppButton size="sm" variant="secondary" to="/dashboard/grading">Open grade sheets</AppButton>
          </div>
        </AppCard>

        <AppCard
          v-if="isStaff"
          title="Registrar workspace"
          description="Live counts across the admissions pipeline."
        >
          <div class="stat-pair">
            <div class="mini-stat">
              <p class="mini-stat__label">Open applications</p>
              <p class="mini-stat__value">{{ openRegistrations }}</p>
            </div>
            <div class="mini-stat">
              <p class="mini-stat__label">Approved</p>
              <p class="mini-stat__value">{{ regCounts.approved ?? 0 }}</p>
            </div>
            <div class="mini-stat">
              <p class="mini-stat__label">Open enrollments</p>
              <p class="mini-stat__value">{{ openEnrollments }}</p>
            </div>
            <div class="mini-stat">
              <p class="mini-stat__label">Enrolled</p>
              <p class="mini-stat__value">{{ enrollCounts.enrolled ?? 0 }}</p>
            </div>
          </div>
          <div class="card-actions">
            <AppButton size="sm" variant="secondary" to="/dashboard/admin/registrations">Review applications</AppButton>
            <AppButton size="sm" variant="secondary" to="/dashboard/admin/enrollments">Manage enrollments</AppButton>
            <AppButton v-if="isAdmin" size="sm" variant="secondary" to="/dashboard/admin/announcements">Announcements</AppButton>
          </div>
        </AppCard>

        <AppCard title="Notifications" description="Your latest updates.">
          <template v-if="notifications.length">
            <ul class="notif-list">
              <li v-for="n in notifications.slice(0, 5)" :key="n.id" class="notif" :class="{ 'is-unread': !n.readAt }">
                <div class="notif__head">
                  <span class="notif__title">{{ n.title }}</span>
                  <span class="notif__date">{{ formatDate(n.createdAt) }}</span>
                </div>
                <p class="notif__body">{{ n.body }}</p>
              </li>
            </ul>
            <div class="card-actions">
              <AppButton size="sm" variant="ghost" :loading="markingAll" @click="markAllRead">Mark all as read</AppButton>
            </div>
          </template>
          <EmptyState v-else title="No notifications" description="Updates about your applications and grades will appear here." />
        </AppCard>

        <AppCard title="Security" description="Keep your account safe.">
          <div class="security-list">
            <p class="row">
              <span>Password</span>
              <AppButton variant="secondary" size="sm" to="/dashboard/settings/password">Change password</AppButton>
            </p>
            <p class="row">
              <span>Announcements</span>
              <AppButton variant="secondary" size="sm" to="/dashboard/announcements">View all</AppButton>
            </p>
          </div>
        </AppCard>
      </div>
    </template>

    <AppAlert v-else variant="error" title="Could not load your dashboard">
      Please refresh the page or sign in again.
    </AppAlert>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useAuth } from '~/composables/useAuth'
import { useAsyncData } from '#app'
import { roleLabel, statusMeta } from '~/utils/status'
import { apiFetch } from '~/composables/useApi'
import type { RoleKey } from '#shared/types/auth'

definePageMeta({ layout: 'app', middleware: 'auth' })
useSeoMeta({ title: 'Dashboard' })

interface Overview {
  user: {
    id: string; email: string; fullName: string; firstName: string; lastName: string; middleName: string | null
    status: string; emailVerified: boolean; roles: RoleKey[]; createdAt: string
  }
  profile: { type: string; studentNumber: string | null; dateOfBirth: string | null; contactNumber: string | null; address: string | null }
  application: {
    id: string; status: string; intendedGradeLevelId: string | null
    intendedGradeLevelName: string | null; academicYearName: string | null
    submittedAt: string | null; reviewedAt: string | null; reviewNote: string | null
  } | null
}
interface EnrollmentRow { id: string; status: string; gradeLevelName: string | null; sectionName: string | null }
interface AssignmentRow { id: string; subjectCode: string | null; subjectName: string | null; gradeLevelName: string | null; sectionName: string | null; isActive: boolean }
interface NotificationRow { id: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string }

const auth = useAuth()
const firstName = computed(() => auth.user.value?.firstName || 'there')
const today = computed(() => {
  return new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
})

const roles = computed(() => auth.user.value?.roles ?? [])
const isStudent = computed(() => roles.value.includes('student'))
const isTeacher = computed(() => roles.value.includes('teacher'))
const isStaff = computed(() => roles.value.includes('admin') || roles.value.includes('registrar'))
const isAdmin = computed(() => roles.value.includes('admin'))

const { data: overview, pending } = await useAsyncData<Overview>('me-overview', () =>
  apiFetch<Overview>('/api/me/overview')
)

const enrollment = ref<EnrollmentRow | null>(null)
const gradeCount = ref(0)
const assignments = ref<AssignmentRow[]>([])
const sheetsNeedingAction = ref(0)
const regCounts = ref<Record<string, number>>({})
const enrollCounts = ref<Record<string, number>>({})

const notifications = ref<NotificationRow[]>([])
const markingAll = ref(false)

onMounted(async () => {
  if (isStudent.value) {
    try {
      const [enrollments, grades] = await Promise.all([
        apiFetch<EnrollmentRow[]>('/api/me/enrollments'),
        apiFetch<unknown[]>('/api/me/grades'),
      ])
      enrollment.value = enrollments.find((e) => ['pending', 'under_review', 'approved', 'enrolled'].includes(e.status)) ?? enrollments[0] ?? null
      gradeCount.value = grades.length
    } catch { /* non-blocking */ }
  }
  if (isTeacher.value) {
    try {
      const [list, sheets] = await Promise.all([
        apiFetch<AssignmentRow[]>(`/api/academic/teacher-assignments?teacherUserId=${auth.user.value?.id}`),
        apiFetch<{ status: string }[]>('/api/grading/sheets'),
      ])
      assignments.value = list.filter((a) => a.isActive)
      sheetsNeedingAction.value = sheets.filter((s) => ['draft', 'submitted'].includes(s.status)).length
    } catch { /* non-blocking */ }
  }
  if (isStaff.value) {
    try {
      const [reg, enroll] = await Promise.all([
        apiFetch<Record<string, number>>('/api/registrations/stats'),
        apiFetch<Record<string, number>>('/api/enrollments/stats'),
      ])
      regCounts.value = reg
      enrollCounts.value = enroll
    } catch { /* non-blocking */ }
  }
  try {
    notifications.value = await apiFetch<NotificationRow[]>('/api/me/notifications')
  } catch { /* non-blocking */ }
})

const openRegistrations = computed(() =>
  (regCounts.value.submitted ?? 0) + (regCounts.value.under_review ?? 0) + (regCounts.value.needs_information ?? 0))
const openEnrollments = computed(() =>
  (enrollCounts.value.pending ?? 0) + (enrollCounts.value.under_review ?? 0) + (enrollCounts.value.approved ?? 0))

async function markAllRead() {
  markingAll.value = true
  try {
    await apiFetch('/api/me/notifications/read-all', { method: 'POST' })
    notifications.value = notifications.value.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() }))
  } catch { /* non-blocking */ } finally {
    markingAll.value = false
  }
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}
</script>

<style scoped>
.dash-grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
@media (min-width: 1024px) { .dash-grid { grid-template-columns: 1fr 1fr; } }
.defs { display: flex; flex-direction: column; gap: 0.625rem; }
.defs > div { display: flex; justify-content: space-between; align-items: center; gap: 1rem; font-size: 0.9375rem; }
.defs dt { color: var(--color-primary-500); }
.defs dd { color: var(--color-primary-900); font-weight: 500; text-align: right; }
.role-pill { display: inline-flex; padding: 0.125rem 0.5rem; background: var(--color-primary-50); color: var(--color-primary-800); border-radius: 9999px; font-size: 0.75rem; margin-right: 0.25rem; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 1rem; font-size: 0.9375rem; }
.row .muted { color: var(--color-primary-500); }
.row .strong { color: var(--color-primary-900); font-weight: 500; }
.review-note { display: flex; flex-direction: column; gap: 0.25rem; margin-top: 0.75rem; background: var(--color-surface-2); padding: 0.75rem; border-radius: 0.5rem; font-size: 0.9375rem; color: var(--color-primary-800); }
.muted { color: var(--color-primary-500); font-size: 0.9375rem; }
.mt-2 { margin-top: 0.5rem; }
.card-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.875rem; }
.stat-pair { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.625rem; }
.mini-stat { background: var(--color-surface-2, #f6f8fa); border: 1px solid var(--color-border); border-radius: 0.5rem; padding: 0.625rem 0.75rem; }
.mini-stat__label { font-size: 0.6875rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--color-primary-500); }
.mini-stat__value { font-size: 1.25rem; font-weight: 600; color: var(--color-primary-950); }
.notif-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.625rem; }
.notif { border: 1px solid var(--color-border); border-radius: 0.5rem; padding: 0.625rem 0.75rem; }
.notif.is-unread { border-left: 3px solid var(--color-accent-400, #eab308); background: var(--color-surface-2, #f6f8fa); }
.notif__head { display: flex; justify-content: space-between; gap: 0.5rem; }
.notif__title { font-weight: 500; color: var(--color-primary-900); font-size: 0.9375rem; }
.notif__date { font-size: 0.75rem; color: var(--color-primary-500); white-space: nowrap; }
.notif__body { font-size: 0.875rem; color: var(--color-primary-700); margin-top: 0.25rem; }
.security-list { display: flex; flex-direction: column; gap: 0.625rem; }
.loading-grid { display: grid; gap: 1rem; grid-template-columns: 1fr; }
@media (min-width: 1024px) { .loading-grid { grid-template-columns: 1fr 1fr; } }
.loading-card { background: #fff; border: 1px solid var(--color-border); border-radius: 0.75rem; height: 12rem; animation: pulse 1.5s ease-in-out infinite; }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.6; } }
</style>

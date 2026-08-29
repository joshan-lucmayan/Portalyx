<template>
  <div>
    <div class="back-link"><NuxtLink to="/dashboard/grading">← All grade sheets</NuxtLink></div>

    <div v-if="pending" class="loading-block">Loading…</div>
    <template v-else-if="sheet">
      <PageHeader :title="`${sheet.subjectCode} — ${sheet.subjectName}`" :description="`${sheet.gradeLevelName ?? ''} · ${sheet.sectionName ?? ''} · ${sheet.gradingPeriodName ?? ''} · ${sheet.academicYearName ?? ''}`">
        <template #actions>
          <StatusBadge :tone="statusMeta(sheet.status).tone" :label="statusMeta(sheet.status).label" />
        </template>
      </PageHeader>

      <div class="sheet-grid">
        <div class="sheet-main">
          <AppCard :title="editable ? 'Enter grades' : 'Grades'" :description="editable ? 'Scores are 0–100. The final score is weighted by the grading components.' : sheet.releasedAt ? `Released ${formatDate(sheet.releasedAt)}` : 'This sheet is read-only.'">
            <div v-if="sheet.entries.length === 0" class="mt-2">
              <EmptyState title="No students" description="No enrolled students were found for this section when the sheet was created." />
            </div>
            <div v-else class="table-scroll">
              <table class="grade-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th v-for="c in sheet.components" :key="c.id" class="num">
                      {{ c.code }} <span class="weight">({{ c.defaultWeight }}%)</span>
                    </th>
                    <th class="num">Final</th>
                    <th>Remark</th>
                    <th v-if="editable">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="entry in localEntries" :key="entry.enrollmentId">
                    <td>
                      <span class="student-name">{{ entry.studentName }}</span>
                      <span class="student-meta">{{ entry.studentNumber || '—' }}</span>
                    </td>
                    <td v-for="c in sheet.components" :key="c.id" class="num">
                      <input
                        v-if="editable"
                        v-model.number="entry.scores[c.id]"
                        type="number" min="0" max="100" step="0.01" class="score-input" inputmode="decimal"
                        :aria-label="`${entry.studentName} ${c.name}`"
                      />
                      <span v-else>{{ entry.scores[c.id] ?? '—' }}</span>
                    </td>
                    <td class="num final">{{ computedFinal(entry) ?? '—' }}</td>
                    <td>
                      <StatusBadge v-if="effectiveRemark(entry)" :tone="effectiveRemark(entry) === 'Passed' ? 'success' : 'danger'" :label="effectiveRemark(entry)!" />
                      <span v-else class="muted">—</span>
                    </td>
                    <td v-if="editable">
                      <input v-model="entry.remarks" type="text" class="notes-input" aria-label="Notes" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <AppAlert v-if="formError" variant="error" class="mt-3">{{ formError }}</AppAlert>
            <AppAlert v-if="saved" variant="success" class="mt-3" title="Saved">Grades updated.</AppAlert>
            <div v-if="editable && sheet.entries.length" class="form-actions mt-3">
              <AppButton variant="primary" :loading="saving" @click="onSave">Save grades</AppButton>
            </div>
          </AppCard>
        </div>

        <div class="sheet-side">
          <AppCard title="Sheet details">
            <dl class="defs">
              <div><dt>Teacher</dt><dd>{{ sheet.teacherName }}</dd></div>
              <div><dt>Period</dt><dd>{{ sheet.gradingPeriodName }}</dd></div>
              <div><dt>Status</dt><dd><StatusBadge :tone="statusMeta(sheet.status).tone" :label="statusMeta(sheet.status).label" /></dd></div>
              <div><dt>Released</dt><dd>{{ sheet.releasedAt ? formatDate(sheet.releasedAt) : '—' }}</dd></div>
            </dl>
            <p v-if="sheet.note" class="note mt-2"><span class="muted">Note:</span> {{ sheet.note }}</p>
          </AppCard>

          <AppCard title="Actions" class="mt-3" description="Move this sheet through the grading workflow.">
            <div class="actions">
              <AppButton v-if="can('submitted')" variant="primary" @click="act('submitted')">Submit for review</AppButton>
              <AppButton v-if="can('draft')" variant="secondary" @click="act('draft')">Retract to draft</AppButton>
              <AppButton v-if="can('reviewed')" variant="secondary" @click="act('reviewed')">Mark reviewed</AppButton>
              <AppButton v-if="can('finalized')" variant="accent" @click="act('finalized')">Finalize &amp; release</AppButton>
              <AppButton v-if="can('locked')" variant="secondary" @click="act('locked')">Lock</AppButton>
            </div>
            <p class="hint mt-2">Finalizing releases the grades to students immediately.</p>
          </AppCard>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'
import { useAuth } from '~/composables/useAuth'
import { statusMeta } from '~/utils/status'

definePageMeta({ layout: 'app', middleware: 'auth' })
useSeoMeta({ title: 'Grade sheet' })

const route = useRoute()
const auth = useAuth()
const id = computed(() => String(route.params.id))

interface ComponentRow { id: string; code: string; name: string; defaultWeight: number }
interface Sheet {
  id: string
  status: string
  releasedAt: string | null
  note: string | null
  teacherUserId: string | null
  teacherName: string | null
  subjectCode: string | null
  subjectName: string | null
  sectionName: string | null
  gradeLevelName: string | null
  academicYearName: string | null
  gradingPeriodName: string | null
  components: ComponentRow[]
  entries: { id: string; enrollmentId: string; studentName: string; studentNumber: string | null; componentScores: Record<string, number>; finalScore: number | null; remark: string | null; remarks: string | null }[]
}

const { data: sheet, pending, refresh } = await useAsyncData<Sheet | null>(`grade-sheet-${id.value}`, () =>
  apiFetch<Sheet>(`/api/grading/sheets/${id.value}`),
)

const isStaff = computed(() => auth.hasRole(['admin', 'registrar']))
const isOwner = computed(() => sheet.value?.teacherUserId === auth.user.value?.id)
const editable = computed(() => !!sheet.value && sheet.value.status === 'draft' && (isOwner.value || isStaff.value))

interface LocalEntry { enrollmentId: string; studentName: string; studentNumber: string | null; scores: Record<string, number | null>; remarks: string | null }
const localEntries = ref<LocalEntry[]>([])

function hydrate() {
  if (!sheet.value) return
  localEntries.value = sheet.value.entries.map((e) => ({
    enrollmentId: e.enrollmentId,
    studentName: e.studentName,
    studentNumber: e.studentNumber,
    scores: { ...e.componentScores },
    remarks: e.remarks ?? '',
  }))
}
hydrate()
watch(() => sheet.value, hydrate)

function weighted(entry: LocalEntry): number | null {
  if (!sheet.value) return null
  let total = 0
  let hasAny = false
  for (const c of sheet.value.components) {
    const v = entry.scores[c.id]
    if (typeof v === 'number' && !Number.isNaN(v)) {
      total += v * c.defaultWeight
      hasAny = true
    }
  }
  return hasAny ? Math.round((total / 100) * 100) / 100 : null
}

function computedFinal(entry: LocalEntry): number | null {
  return weighted(entry)
}

function effectiveRemark(entry: LocalEntry): string | null {
  const f = weighted(entry)
  if (f === null) return null
  return f >= 75 ? 'Passed' : 'Failed'
}

const saving = ref(false)
const saved = ref(false)
const formError = ref<string | null>(null)

async function onSave() {
  formError.value = null
  saved.value = false
  if (!sheet.value) return
  const entries = localEntries.value.map((e) => {
    const scores: Record<string, number> = {}
    for (const c of sheet.value!.components) {
      const v = e.scores[c.id]
      if (typeof v === 'number' && !Number.isNaN(v)) scores[c.id] = v
    }
    return { enrollmentId: e.enrollmentId, scores, remarks: e.remarks?.trim() || null }
  })
  saving.value = true
  try {
    const updated = await apiFetch<Sheet>(`/api/grading/sheets/${id.value}/entries`, {
      method: 'PUT',
      body: { entries },
    })
    sheet.value = updated
    hydrate()
    saved.value = true
    setTimeout(() => (saved.value = false), 2500)
  } catch (err: unknown) {
    const e = err as { message?: string }
    formError.value = e?.message || 'Could not save grades.'
  } finally {
    saving.value = false
  }
}

type ActionKind = 'submitted' | 'reviewed' | 'finalized' | 'locked' | 'draft'

function can(action: ActionKind): boolean {
  if (!sheet.value) return false
  const s = sheet.value.status
  if (action === 'submitted') return s === 'draft' && (isOwner.value || isStaff.value)
  if (action === 'draft') return s === 'submitted' && isOwner.value
  if (action === 'reviewed') return s === 'submitted' && isStaff.value
  if (action === 'finalized') return (s === 'submitted' || s === 'reviewed') && isStaff.value
  if (action === 'locked') return s === 'finalized' && isStaff.value
  return false
}

const ACTION_LABELS: Record<ActionKind, string> = {
  submitted: 'Submit for review',
  draft: 'Retract to draft',
  reviewed: 'Mark reviewed',
  finalized: 'Finalize & release',
  locked: 'Lock',
}

async function act(action: ActionKind) {
  formError.value = null
  try {
    await apiFetch(`/api/grading/sheets/${id.value}/transition`, {
      method: 'POST',
      body: { toStatus: action },
    })
    await refresh()
  } catch (err: unknown) {
    const e = err as { message?: string }
    formError.value = e?.message || `Could not ${ACTION_LABELS[action].toLowerCase()}.`
  }
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}
</script>

<style scoped>
.back-link { margin-bottom: 0.5rem; font-size: 0.875rem; }
.back-link a { color: var(--color-primary-700); }
.sheet-grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
@media (min-width: 1024px) { .sheet-grid { grid-template-columns: 2fr 1fr; } }
.mt-2 { margin-top: 0.5rem; }
.mt-3 { margin-top: 0.75rem; }
.table-scroll { overflow-x: auto; }
.grade-table { width: 100%; border-collapse: collapse; font-size: 0.9375rem; min-width: 40rem; }
.grade-table th { text-align: left; font-weight: 600; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--color-primary-500); padding: 0.5rem 0.625rem; border-bottom: 1px solid var(--color-border); }
.grade-table th.num, .grade-table td.num { text-align: right; }
.grade-table th .weight { font-weight: 400; text-transform: none; letter-spacing: 0; }
.grade-table td { padding: 0.5rem 0.625rem; border-bottom: 1px solid var(--color-border); vertical-align: middle; }
.grade-table tr:last-child td { border-bottom: 0; }
.student-name { display: block; font-weight: 500; color: var(--color-primary-900); }
.student-meta { display: block; font-size: 0.75rem; color: var(--color-primary-500); }
.final { font-weight: 600; color: var(--color-primary-900); }
.score-input { width: 4.5rem; padding: 0.3rem 0.45rem; border: 1px solid var(--color-border); border-radius: 0.375rem; font-size: 0.875rem; text-align: right; }
.notes-input { width: 100%; min-width: 8rem; padding: 0.3rem 0.45rem; border: 1px solid var(--color-border); border-radius: 0.375rem; font-size: 0.875rem; }
.actions { display: flex; flex-direction: column; gap: 0.5rem; }
.form-actions { display: flex; justify-content: flex-end; }
.defs { display: flex; flex-direction: column; gap: 0.625rem; }
.defs > div { display: flex; justify-content: space-between; gap: 1rem; padding-bottom: 0.5rem; border-bottom: 1px dashed var(--color-border); }
.defs > div:last-child { border-bottom: 0; padding-bottom: 0; }
.defs dt { color: var(--color-primary-500); }
.defs dd { color: var(--color-primary-900); font-weight: 500; text-align: right; }
.note { font-size: 0.9375rem; color: var(--color-primary-800); }
.hint { font-size: 0.8125rem; color: var(--color-primary-500); }
.muted { color: var(--color-primary-500); }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

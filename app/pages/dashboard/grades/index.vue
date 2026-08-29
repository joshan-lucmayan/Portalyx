<template>
  <div>
    <PageHeader title="My grades" description="Your released grades for the current school year." />

    <div v-if="pending" class="loading-block">Loading…</div>
    <template v-else>
      <div v-if="(components ?? []).length" class="legend">
        <span class="legend__label">Grading components:</span>
        <span v-for="c in (components ?? [])" :key="c.id" class="legend__item">{{ c.code }} — {{ c.name }} ({{ c.defaultWeight }}%)</span>
      </div>

      <EmptyState
        v-if="groups.length === 0"
        title="No grades released yet"
        description="Your teachers' grades will appear here once they are finalized and released."
      />

      <div v-for="group in groups" :key="group.periodId" class="period-block">
        <h2 class="period-title">{{ group.periodName }}</h2>
        <div class="table-scroll">
          <table class="grade-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Teacher</th>
                    <th v-for="c in (components ?? [])" :key="c.id" class="num">{{ c.code }}</th>
                <th class="num">Final</th>
                <th>Remark</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="g in group.grades" :key="`${group.periodId}-${g.subjectId}`">
                <td>
                  <span class="subject-name">{{ g.subjectCode }} — {{ g.subjectName }}</span>
                </td>
                <td>{{ g.teacherName ?? '—' }}</td>
                <td v-for="c in (components ?? [])" :key="c.id" class="num">{{ g.componentScores[c.id] ?? '—' }}</td>
                <td class="num final">{{ g.finalScore ?? '—' }}</td>
                <td>
                  <StatusBadge v-if="g.remark" :tone="g.remark === 'Passed' ? 'success' : 'danger'" :label="g.remark" />
                  <span v-else class="muted">—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'

definePageMeta({ layout: 'app', middleware: 'auth' })
useSeoMeta({ title: 'My grades' })

interface ComponentRow { id: string; code: string; name: string; defaultWeight: number }
interface GradeRow {
  gradingPeriodId: string
  gradingPeriodName: string
  gradingPeriodSortOrder: number
  subjectId: string
  subjectCode: string
  subjectName: string
  teacherName: string | null
  componentScores: Record<string, number>
  finalScore: number | null
  remark: string | null
}

const { data: components } = await useAsyncData<ComponentRow[]>('grade-components', () =>
  apiFetch<ComponentRow[]>('/api/grading/components'),
)
const { data: grades, pending } = await useAsyncData<GradeRow[]>('my-grades', () =>
  apiFetch<GradeRow[]>('/api/me/grades'),
)

interface PeriodGroup { periodId: string; periodName: string; sortOrder: number; grades: GradeRow[] }
const groups = computed<PeriodGroup[]>(() => {
  const map = new Map<string, PeriodGroup>()
  for (const g of grades.value ?? []) {
    let group = map.get(g.gradingPeriodId)
    if (!group) {
      group = { periodId: g.gradingPeriodId, periodName: g.gradingPeriodName, sortOrder: g.gradingPeriodSortOrder, grades: [] }
      map.set(g.gradingPeriodId, group)
    }
    group.grades.push(g)
  }
  return [...map.values()].sort((a, b) => a.sortOrder - b.sortOrder)
})
</script>

<style scoped>
.legend { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-bottom: 1.25rem; font-size: 0.8125rem; color: var(--color-primary-600); }
.legend__label { font-weight: 600; color: var(--color-primary-700); }
.legend__item { background: #fff; border: 1px solid var(--color-border); border-radius: 9999px; padding: 0.2rem 0.625rem; }
.period-block { margin-bottom: 1.75rem; }
.period-title { font-size: 1.0625rem; font-weight: 600; color: var(--color-primary-900); margin-bottom: 0.625rem; }
.table-scroll { overflow-x: auto; border: 1px solid var(--color-border); border-radius: 0.625rem; background: #fff; }
.grade-table { width: 100%; border-collapse: collapse; font-size: 0.9375rem; min-width: 36rem; }
.grade-table th { text-align: left; font-weight: 600; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--color-primary-500); padding: 0.625rem; border-bottom: 1px solid var(--color-border); }
.grade-table th.num, .grade-table td.num { text-align: right; }
.grade-table td { padding: 0.625rem; border-bottom: 1px solid var(--color-border); }
.grade-table tr:last-child td { border-bottom: 0; }
.subject-name { font-weight: 500; color: var(--color-primary-900); }
.final { font-weight: 600; color: var(--color-primary-900); }
.muted { color: var(--color-primary-500); }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

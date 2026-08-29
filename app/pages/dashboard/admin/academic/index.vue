<template>
  <div>
    <PageHeader
      title="Academic structure"
      description="Manage academic years, grading periods, grade levels, sections, subjects, programs, and teacher assignments."
    />

    <div class="admin-grid">
      <NuxtLink v-for="card in cards" :key="card.to" :to="card.to" class="admin-card">
        <div class="admin-card__icon" :style="{ background: card.bg, color: card.fg }" v-html="card.icon" />
        <h3 class="admin-card__title">{{ card.title }}</h3>
        <p class="admin-card__body">{{ card.body }}</p>
        <span class="admin-card__cta">Open →</span>
      </NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'app', middleware: ['auth', 'admin-only'] })
useSeoMeta({ title: 'Academic structure' })

const cards = [
  { to: '/dashboard/admin/academic/years', title: 'Academic years', body: 'Create school years, set the current year, and manage quarters.', bg: '#e2ebf3', fg: '#1e3855', icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-6 w-6"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>' },
  { to: '/dashboard/admin/academic/grade-levels', title: 'Grade levels', body: 'Manage the grade-level catalog used across the system.', bg: '#dcfce7', fg: '#14532d', icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-6 w-6"><path d="M3 12h4l3-9 4 18 3-9h4"/></svg>' },
  { to: '/dashboard/admin/academic/subjects', title: 'Subjects', body: 'Catalog subjects and link them to grade levels.', bg: '#fdf9ec', fg: '#72421d', icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-6 w-6"><path d="M4 19V5h12l4 4v10H4z"/><path d="M16 4v4h4"/></svg>' },
  { to: '/dashboard/admin/academic/sections', title: 'Sections', body: 'Create class sections per academic year and grade level.', bg: '#dbeafe', fg: '#1e40af', icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-6 w-6"><circle cx="9" cy="7" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><circle cx="17" cy="7" r="3"/><path d="M22 21a5 5 0 0 0-7-4.5"/></svg>' },
  { to: '/dashboard/admin/academic/programs', title: 'Programs', body: 'Optional tracks (e.g. SHS strands) for the school.', bg: '#fee2e2', fg: '#7f1d1d', icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-6 w-6"><path d="M4 4h16v4H4z"/><path d="M4 10h16v4H4z"/><path d="M4 16h16v4H4z"/></svg>' },
  { to: '/dashboard/admin/academic/teacher-assignments', title: 'Teacher assignments', body: 'Assign teachers to subjects and sections per year.', bg: '#f2f6fa', fg: '#234468', icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-6 w-6"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>' },
  { to: '/dashboard/admin/academic/grading-components', title: 'Grading components', body: 'Configure the components and weights used to compute grades.', bg: '#eef2ff', fg: '#3730a3', icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-6 w-6"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>' },
]
</script>

<style scoped>
.admin-grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
@media (min-width: 640px) { .admin-grid { grid-template-columns: repeat(2, 1fr); } }
@media (min-width: 1024px) { .admin-grid { grid-template-columns: repeat(3, 1fr); } }

.admin-card {
  display: block;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 0.75rem;
  padding: 1.25rem;
  transition: border-color 120ms ease, transform 120ms ease, box-shadow 120ms ease;
  color: var(--color-primary-900);
}
.admin-card:hover { border-color: var(--color-primary-300); transform: translateY(-1px); box-shadow: 0 6px 18px rgba(15, 34, 53, 0.06); }
.admin-card__icon { display: inline-flex; align-items: center; justify-content: center; width: 2.5rem; height: 2.5rem; border-radius: 0.5rem; margin-bottom: 0.75rem; }
.admin-card__title { font-size: 1.0625rem; font-weight: 600; margin-bottom: 0.25rem; }
.admin-card__body { color: var(--color-primary-500); font-size: 0.9375rem; line-height: 1.45; }
.admin-card__cta { display: inline-block; margin-top: 0.625rem; color: var(--color-primary-700); font-weight: 500; font-size: 0.875rem; }
</style>

<template>
  <div>
    <section class="hero">
      <div class="hero__inner">
        <p class="hero__eyebrow">A modern school portal</p>
        <h1 class="hero__title">A secure gateway to your school's records.</h1>
        <p class="hero__lede">
          Portalyx connects students, teachers, registrars, and administrators through a single
          platform for registration, enrollment, grade encoding, and academic history.
        </p>
        <div class="hero__actions">
          <AppButton variant="primary" size="lg" to="/register">Create an account</AppButton>
          <AppButton variant="secondary" size="lg" to="/login">Sign in</AppButton>
        </div>
        <p class="hero__meta">Built with care for students, parents, and educators.</p>
      </div>
      <div class="hero__panel" aria-hidden="true">
        <div class="hero__panel-card">
          <div class="hero__panel-row">
            <span class="hero__panel-dot" />
            <span class="hero__panel-label">Dashboard</span>
            <span class="hero__panel-pill">SY 2026–2027</span>
          </div>
          <div class="hero__panel-grid">
            <div class="hero__panel-stat">
              <p class="hero__panel-stat-label">Enrollment</p>
              <p class="hero__panel-stat-value">Approved</p>
            </div>
            <div class="hero__panel-stat">
              <p class="hero__panel-stat-label">Current grade</p>
              <p class="hero__panel-stat-value">10 · Rizal</p>
            </div>
            <div class="hero__panel-stat">
              <p class="hero__panel-stat-label">Subjects</p>
              <p class="hero__panel-stat-value">7</p>
            </div>
          </div>
          <div class="hero__panel-list">
            <div class="hero__panel-item" v-for="(s, i) in sampleSubjects" :key="i">
              <span class="hero__panel-bar" :style="{ background: s.color }" />
              <span class="hero__panel-item-name">{{ s.name }}</span>
              <span class="hero__panel-item-score">{{ s.score }}</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="features" class="section">
      <div class="section__head">
        <h2>Everything the school needs, in one place.</h2>
        <p>From first registration to final grades — a real, working academic portal.</p>
      </div>
      <div class="feature-grid">
        <article v-for="f in features" :key="f.title" class="feature">
          <div class="feature__icon" :style="{ background: f.bg, color: f.fg }">
            <span v-html="f.icon" />
          </div>
          <h3 class="feature__title">{{ f.title }}</h3>
          <p class="feature__body">{{ f.body }}</p>
        </article>
      </div>
    </section>

    <section id="roles" class="section section--alt">
      <div class="section__head">
        <h2>Built for every role in the school community.</h2>
        <p>Each role gets the right tools — nothing more, nothing less.</p>
      </div>
      <div class="role-grid">
        <article v-for="r in roles" :key="r.title" class="role-card">
          <p class="role-card__eyebrow">{{ r.eyebrow }}</p>
          <h3 class="role-card__title">{{ r.title }}</h3>
          <p class="role-card__body">{{ r.body }}</p>
          <ul class="role-card__list">
            <li v-for="item in r.items" :key="item">— {{ item }}</li>
          </ul>
        </article>
      </div>
    </section>

    <section class="cta">
      <div class="cta__inner">
        <h2>Ready to open the gateway?</h2>
        <p>Create a student account to begin your registration, or sign in to continue.</p>
        <div class="cta__actions">
          <AppButton variant="accent" size="lg" to="/register">Create account</AppButton>
          <AppButton variant="secondary" size="lg" to="/login">Sign in</AppButton>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
useSeoMeta({
  title: 'Welcome',
  description: 'Portalyx is a secure school portal for registration, enrollment, and academic records.',
})

const sampleSubjects = [
  { name: 'Mathematics', score: '92', color: '#234468' },
  { name: 'Science', score: '88', color: '#2b5480' },
  { name: 'English', score: '94', color: '#8a521c' },
  { name: 'Filipino', score: '90', color: '#15803d' },
]

const features = [
  {
    title: 'Online registration',
    body: 'Prospective students submit applications online. The registrar reviews, requests information, and approves — with a full history of every decision.',
    bg: '#e2ebf3',
    fg: '#1e3855',
    icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-6 w-6"><path d="M4 4h12l4 4v12H4z" stroke-linejoin="round"/><path d="M16 4v4h4" stroke-linejoin="round"/><path d="M8 12h8M8 16h6"/></svg>',
  },
  {
    title: 'Enrollment workflow',
    body: 'Approve students into grade levels and sections. Historical enrollments are preserved year over year — never overwritten.',
    bg: '#dcfce7',
    fg: '#14532d',
    icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-6 w-6"><path d="M4 6h16M4 12h16M4 18h10" stroke-linecap="round"/></svg>',
  },
  {
    title: 'Class & subject setup',
    body: 'Administrators manage school years, grading periods, sections, and the subject catalog. Teachers get assignments automatically.',
    bg: '#fdf9ec',
    fg: '#72421d',
    icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-6 w-6"><path d="M3 9l9-5 9 5-9 5-9-5z"/><path d="M7 11v4c2 1.5 4 1.5 5 1.5s3 0 5-1.5v-4"/></svg>',
  },
  {
    title: 'Gradebook & finalization',
    body: 'Teachers encode grades by component. Sheets move from draft to submitted to finalized, with locked records protected from silent edits.',
    bg: '#dbeafe',
    fg: '#1e40af',
    icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-6 w-6"><path d="M4 19V5h12l4 4v10H4z" stroke-linejoin="round"/><path d="M8 13l3 3 5-6"/></svg>',
  },
  {
    title: 'Student records',
    body: 'Students see their current school year, subjects, and released grades — nothing more, nothing less. Drafts stay private.',
    bg: '#f2f6fa',
    fg: '#234468',
    icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-6 w-6"><circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/></svg>',
  },
  {
    title: 'Secure by design',
    body: 'scrypt password hashing, hashed session tokens, CSRF and rate-limit protection, and an audit log of every important action.',
    bg: '#fee2e2',
    fg: '#7f1d1d',
    icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-6 w-6"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V6a4 4 0 1 1 8 0v4"/></svg>',
  },
]

const roles = [
  {
    eyebrow: 'For students',
    title: 'Track your application and grades',
    body: 'See your enrollment status, your classes for the term, and the grades your teachers have released.',
    items: ['Submit your registration', 'View enrollment status', 'View released grades', 'Keep your profile up to date'],
  },
  {
    eyebrow: 'For teachers',
    title: 'A focused gradebook',
    body: 'Encode grades by component, save drafts, and submit for review. You only see the students in your assigned classes.',
    items: ['Assigned classes at a glance', 'Component-based gradebook', 'Submit & finalize workflow', 'Releases for student viewing'],
  },
  {
    eyebrow: 'For registrars',
    title: 'Decisions with a paper trail',
    body: 'Review applications, request more information, approve or reject, and assign student numbers. Every decision is recorded.',
    items: ['Application review queue', 'Status change history', 'Student number assignment', 'Enrollment decisions'],
  },
  {
    eyebrow: 'For administrators',
    title: 'A real system, not a demo',
    body: 'Manage academic years, grade levels, sections, subjects, teacher assignments, announcements, and user accounts.',
    items: ['Manage the school structure', 'Manage user accounts', 'Manage announcements', 'Audit log of important actions'],
  },
]
</script>

<style scoped>
.hero {
  display: grid;
  grid-template-columns: 1fr;
  gap: 2.5rem;
  max-width: 80rem;
  margin: 0 auto;
  padding: 4rem 1.25rem 3rem;
  align-items: center;
}
@media (min-width: 1024px) { .hero { grid-template-columns: 1.1fr 0.9fr; padding: 5rem 1.5rem 4rem; } }

.hero__eyebrow {
  display: inline-block;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-accent-600);
  background: var(--color-accent-50);
  padding: 0.25rem 0.625rem;
  border-radius: 9999px;
  margin-bottom: 1rem;
}
.hero__title {
  font-size: clamp(2rem, 4vw, 3.25rem);
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: -0.02em;
  color: var(--color-primary-950);
  margin-bottom: 1rem;
}
.hero__lede { font-size: 1.0625rem; color: var(--color-primary-700); max-width: 36rem; line-height: 1.55; }
.hero__actions { display: flex; flex-wrap: wrap; gap: 0.625rem; margin-top: 1.75rem; }
.hero__meta { margin-top: 1rem; color: var(--color-primary-500); font-size: 0.875rem; }

.hero__panel { display: flex; justify-content: center; }
.hero__panel-card {
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 1rem;
  padding: 1.25rem;
  width: 100%;
  max-width: 26rem;
  box-shadow: 0 18px 40px rgba(15, 34, 53, 0.10);
}
.hero__panel-row { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 1rem; }
.hero__panel-dot { width: 0.625rem; height: 0.625rem; background: var(--color-success); border-radius: 9999px; }
.hero__panel-label { font-weight: 600; color: var(--color-primary-900); font-size: 0.9375rem; }
.hero__panel-pill { margin-left: auto; background: var(--color-primary-50); color: var(--color-primary-800); border-radius: 9999px; padding: 0.125rem 0.625rem; font-size: 0.75rem; }

.hero__panel-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; margin-bottom: 1rem; }
.hero__panel-stat { background: var(--color-surface-2); border: 1px solid var(--color-border); border-radius: 0.5rem; padding: 0.625rem 0.75rem; }
.hero__panel-stat-label { font-size: 0.6875rem; color: var(--color-primary-500); text-transform: uppercase; letter-spacing: 0.04em; }
.hero__panel-stat-value { font-weight: 600; color: var(--color-primary-900); font-size: 0.9375rem; }

.hero__panel-list { display: flex; flex-direction: column; gap: 0.5rem; }
.hero__panel-item { display: flex; align-items: center; gap: 0.75rem; padding: 0.5rem 0.75rem; border: 1px solid var(--color-border); border-radius: 0.5rem; }
.hero__panel-bar { width: 0.25rem; height: 1.25rem; border-radius: 2px; }
.hero__panel-item-name { flex: 1; font-size: 0.9375rem; color: var(--color-primary-800); }
.hero__panel-item-score { font-weight: 600; color: var(--color-primary-900); }

.section { max-width: 80rem; margin: 0 auto; padding: 3rem 1.25rem; }
.section--alt { background: #fff; border-top: 1px solid var(--color-border); border-bottom: 1px solid var(--color-border); }
.section__head { text-align: center; max-width: 40rem; margin: 0 auto 2.5rem; }
.section__head h2 { font-size: clamp(1.5rem, 2.5vw, 2.125rem); margin-bottom: 0.5rem; }
.section__head p { color: var(--color-primary-500); font-size: 1rem; }

.feature-grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
@media (min-width: 640px) { .feature-grid { grid-template-columns: repeat(2, 1fr); } }
@media (min-width: 1024px) { .feature-grid { grid-template-columns: repeat(3, 1fr); } }
.feature { background: #fff; border: 1px solid var(--color-border); border-radius: 0.75rem; padding: 1.25rem; }
.feature__icon { display: inline-flex; align-items: center; justify-content: center; width: 2.5rem; height: 2.5rem; border-radius: 0.5rem; margin-bottom: 0.75rem; }
.feature__title { font-size: 1.0625rem; margin-bottom: 0.375rem; }
.feature__body { color: var(--color-primary-500); font-size: 0.9375rem; line-height: 1.55; }

.role-grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
@media (min-width: 640px) { .role-grid { grid-template-columns: repeat(2, 1fr); } }
.role-card { background: #fff; border: 1px solid var(--color-border); border-radius: 0.75rem; padding: 1.5rem; }
.role-card__eyebrow { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--color-accent-700); font-weight: 600; margin-bottom: 0.375rem; }
.role-card__title { font-size: 1.125rem; margin-bottom: 0.5rem; }
.role-card__body { color: var(--color-primary-500); font-size: 0.9375rem; margin-bottom: 0.75rem; }
.role-card__list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.25rem; color: var(--color-primary-700); font-size: 0.875rem; }

.cta { background: linear-gradient(180deg, var(--color-primary-900) 0%, var(--color-primary-950) 100%); color: #fff; }
.cta__inner { max-width: 48rem; margin: 0 auto; text-align: center; padding: 3.5rem 1.25rem; }
.cta__inner h2 { color: #fff; font-size: clamp(1.625rem, 3vw, 2.25rem); }
.cta__inner p { color: rgba(255,255,255,0.78); margin-top: 0.5rem; }
.cta__actions { display: flex; gap: 0.625rem; justify-content: center; flex-wrap: wrap; margin-top: 1.5rem; }
</style>

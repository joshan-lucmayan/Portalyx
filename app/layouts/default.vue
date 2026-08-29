<template>
  <div class="public-layout">
    <header class="public-nav">
      <div class="public-nav__inner">
        <BrandMark />
        <nav class="public-nav__links" aria-label="Primary">
          <NuxtLink to="/#features">Features</NuxtLink>
          <NuxtLink to="/#roles">For your role</NuxtLink>
        </nav>
        <div class="public-nav__actions">
          <ClientOnly>
            <template v-if="auth.user.value">
              <AppButton variant="ghost" to="/dashboard">Open dashboard</AppButton>
            </template>
            <template v-else>
              <AppButton variant="ghost" to="/login">Log in</AppButton>
              <AppButton variant="primary" to="/register">Get started</AppButton>
            </template>
          </ClientOnly>
        </div>
      </div>
    </header>

    <main>
      <slot />
    </main>

    <footer class="public-footer">
      <div class="public-footer__inner">
        <div class="public-footer__brand">
          <BrandMark />
          <p class="public-footer__tagline">Your gateway to school.</p>
        </div>
        <p class="public-footer__meta">© {{ new Date().getFullYear() }} Portalyx. Built for the whole school community.</p>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { useAuth } from '~/composables/useAuth'
const auth = useAuth()
</script>

<style scoped>
.public-layout { min-height: 100vh; display: flex; flex-direction: column; }
.public-nav {
  position: sticky;
  top: 0;
  background: rgba(246, 247, 249, 0.85);
  backdrop-filter: saturate(140%) blur(8px);
  border-bottom: 1px solid var(--color-border);
  z-index: 10;
}
.public-nav__inner {
  max-width: 80rem;
  margin: 0 auto;
  padding: 0.875rem 1.25rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.public-nav__links { display: none; gap: 1.25rem; font-size: 0.9375rem; }
@media (min-width: 768px) { .public-nav__links { display: flex; } }
.public-nav__links a { color: var(--color-primary-700); }
.public-nav__actions { display: flex; align-items: center; gap: 0.5rem; }

.public-footer {
  border-top: 1px solid var(--color-border);
  background: #fff;
  margin-top: 4rem;
}
.public-footer__inner {
  max-width: 80rem;
  margin: 0 auto;
  padding: 2rem 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  align-items: flex-start;
  justify-content: space-between;
}
@media (min-width: 640px) {
  .public-footer__inner { flex-direction: row; align-items: center; }
}
.public-footer__brand { display: flex; align-items: center; gap: 0.75rem; }
.public-footer__tagline { color: var(--color-primary-500); font-size: 0.875rem; }
.public-footer__meta { color: var(--color-primary-500); font-size: 0.875rem; }
</style>

<template>
  <div class="app-shell" :class="{ 'is-drawer-open': drawerOpen }">
    <aside class="app-sidebar" :class="{ 'is-open': drawerOpen }" aria-label="Primary">
      <div class="app-sidebar__brand">
        <BrandMark />
        <button
          class="app-sidebar__close"
          aria-label="Close navigation"
          @click="drawerOpen = false"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>

      <nav class="app-sidebar__nav">
        <div v-for="(group, gi) in groups" :key="gi" class="app-sidebar__group">
          <p class="app-sidebar__group-title">{{ group.title }}</p>
          <NuxtLink
            v-for="item in group.items"
            :key="item.to"
            :to="item.to"
            class="app-sidebar__link"
            active-class="is-active"
            @click="drawerOpen = false"
          >
            <span class="app-sidebar__bar" aria-hidden="true" />
            <span>{{ item.label }}</span>
          </NuxtLink>
        </div>
      </nav>

      <div class="app-sidebar__foot">
        <p class="app-sidebar__help">Need help? Contact your school office.</p>
      </div>
    </aside>

    <div class="app-shell__scrim" @click="drawerOpen = false" />

    <div class="app-shell__column">
      <header class="app-topbar">
        <div class="app-topbar__left">
          <button
            class="app-topbar__menu"
            aria-label="Open navigation"
            @click="drawerOpen = true"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5">
              <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>
          <span class="app-topbar__title">Portalyx</span>
        </div>

        <div class="app-topbar__right">
          <ClientOnly>
            <div ref="menuRef" class="app-user">
              <button
                class="app-user__btn"
                aria-haspopup="menu"
                :aria-expanded="menuOpen"
                @click="menuOpen = !menuOpen"
              >
                <span class="app-user__avatar">{{ initials }}</span>
                <span class="app-user__name">
                  <span class="app-user__fullname">{{ auth.user.value?.fullName }}</span>
                  <span class="app-user__role">{{ primaryRoleLabel }}</span>
                </span>
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4">
                  <polyline points="6 9 12 15 18 9"/>
                </svg>
              </button>
              <div v-if="menuOpen" class="app-user__menu" role="menu">
                <div class="app-user__menu-head">
                  <p class="app-user__menu-name">{{ auth.user.value?.fullName }}</p>
                  <p class="app-user__menu-email">{{ auth.user.value?.email }}</p>
                  <div class="app-user__menu-roles">
                    <span v-for="r in auth.user.value?.roles" :key="r" class="role-pill">{{ roleLabel(r) }}</span>
                  </div>
                </div>
                <NuxtLink to="/dashboard/profile" class="app-user__menu-item" role="menuitem" @click="menuOpen = false">Profile</NuxtLink>
                <NuxtLink to="/dashboard/settings/password" class="app-user__menu-item" role="menuitem" @click="menuOpen = false">Change password</NuxtLink>
                <button class="app-user__menu-item app-user__menu-item--danger" role="menuitem" @click="signOut">Sign out</button>
              </div>
            </div>
          </ClientOnly>
        </div>
      </header>

      <div class="app-content">
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAuth } from '~/composables/useAuth'
import { useClickOutside } from '~/composables/useDisclosure'
import { roleLabel } from '~/utils/status'

const auth = useAuth()
const drawerOpen = ref(false)
const menuOpen = ref(false)
const menuRef = ref<HTMLElement | null>(null)
useClickOutside(menuRef, () => (menuOpen.value = false))

const initials = computed(() => {
  const u = auth.user.value
  if (!u) return ''
  const first = u.firstName?.[0] ?? ''
  const last = u.lastName?.[0] ?? ''
  return (first + last).toUpperCase()
})

const primaryRoleLabel = computed(() => {
  const roles = auth.user.value?.roles ?? []
  const first = roles[0]
  if (!first) return ''
  return roleLabel(first)
})

const groups = computed(() => {
  const u = auth.user.value
  if (!u) return []
  const all: { title: string; items: { to: string; label: string }[] }[] = []
  const dash = { title: 'Main', items: [{ to: '/dashboard', label: 'Dashboard' }, { to: '/dashboard/announcements', label: 'Announcements' }] }
  all.push(dash)

  if (u.roles.includes('student')) {
    all.push({
      title: 'Student',
      items: [
        { to: '/dashboard/enroll', label: 'Registration' },
        { to: '/dashboard/grades', label: 'My grades' },
        { to: '/dashboard/profile', label: 'Profile' },
        { to: '/dashboard/settings/password', label: 'Security' },
      ],
    })
  } else if (u.roles.includes('teacher')) {
    all.push({
      title: 'Teacher',
      items: [
        { to: '/dashboard/grading', label: 'Grade sheets' },
        { to: '/dashboard/profile', label: 'Profile' },
        { to: '/dashboard/settings/password', label: 'Security' },
      ],
    })
  } else if (u.roles.includes('registrar') || u.roles.includes('admin')) {
    all.push({
      title: 'Administration',
      items: [
        { to: '/dashboard/admin/registrations', label: 'Registration applications' },
        { to: '/dashboard/admin/enrollments', label: 'Enrollments' },
        { to: '/dashboard/grading', label: 'Grade sheets' },
        { to: '/dashboard/profile', label: 'Profile' },
        { to: '/dashboard/settings/password', label: 'Security' },
      ],
    })
    if (u.roles.includes('admin')) {
      all.push({
        title: 'Academic',
        items: [
          { to: '/dashboard/admin/academic', label: 'Overview' },
          { to: '/dashboard/admin/academic/years', label: 'Academic years' },
          { to: '/dashboard/admin/academic/grade-levels', label: 'Grade levels' },
          { to: '/dashboard/admin/academic/subjects', label: 'Subjects' },
          { to: '/dashboard/admin/academic/sections', label: 'Sections' },
          { to: '/dashboard/admin/academic/programs', label: 'Programs' },
          { to: '/dashboard/admin/academic/teacher-assignments', label: 'Teacher assignments' },
          { to: '/dashboard/admin/academic/grading-components', label: 'Grading components' },
          { to: '/dashboard/admin/users', label: 'Users' },
          { to: '/dashboard/admin/audit-logs', label: 'Audit log' },
        ],
      })
    }
  }
  return all
})

async function signOut() {
  menuOpen.value = false
  await auth.logout()
}
</script>

<style scoped>
.app-shell { min-height: 100vh; display: flex; background: var(--color-canvas); }

.app-sidebar {
  position: fixed;
  inset: 0 auto 0 0;
  width: 16rem;
  background: linear-gradient(180deg, var(--color-primary-950) 0%, var(--color-primary-900) 100%);
  color: rgba(255,255,255,0.85);
  display: flex;
  flex-direction: column;
  z-index: 30;
  transform: translateX(-100%);
  transition: transform 200ms ease;
}
.app-sidebar.is-open { transform: translateX(0); }
@media (min-width: 1024px) {
  .app-sidebar { transform: translateX(0); position: sticky; top: 0; height: 100vh; flex-shrink: 0; }
}

.app-shell__scrim {
  position: fixed;
  inset: 0;
  background: rgba(15, 34, 53, 0.4);
  z-index: 20;
  opacity: 0;
  pointer-events: none;
  transition: opacity 200ms ease;
}
@media (min-width: 1024px) { .app-shell__scrim { display: none; } }
.app-shell.is-drawer-open .app-shell__scrim { opacity: 1; pointer-events: auto; }

.app-shell__column { flex: 1; min-width: 0; display: flex; flex-direction: column; }

.app-sidebar__brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid rgba(255,255,255,0.08);
}
.app-sidebar__brand :deep(.text-primary-950) { color: #fff !important; }
.app-sidebar__close { color: #fff; background: transparent; border: 0; padding: 0.25rem; display: inline-flex; }
@media (min-width: 1024px) { .app-sidebar__close { display: none; } }

.app-sidebar__nav { padding: 1rem 0.75rem; flex: 1; overflow-y: auto; }
.app-sidebar__group + .app-sidebar__group { margin-top: 1.25rem; }
.app-sidebar__group-title {
  font-size: 0.6875rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: rgba(255,255,255,0.5);
  padding: 0 0.75rem 0.5rem;
}
.app-sidebar__link {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.75rem 0.5rem 0.875rem;
  border-radius: 0.5rem;
  color: rgba(255,255,255,0.78);
  font-size: 0.9375rem;
  position: relative;
  transition: background-color 120ms ease, color 120ms ease;
}
.app-sidebar__link:hover { background: rgba(255,255,255,0.06); color: #fff; }
.app-sidebar__bar {
  width: 2px;
  align-self: stretch;
  background: transparent;
  border-radius: 2px;
}
.app-sidebar__link.is-active { background: rgba(255,255,255,0.10); color: #fff; }
.app-sidebar__link.is-active .app-sidebar__bar { background: var(--color-accent-400); }

.app-sidebar__foot { padding: 1rem 1.25rem; font-size: 0.75rem; color: rgba(255,255,255,0.5); border-top: 1px solid rgba(255,255,255,0.08); }
.app-sidebar__help { line-height: 1.4; }

.app-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #fff;
  border-bottom: 1px solid var(--color-border);
  padding: 0.75rem 1rem;
  position: sticky;
  top: 0;
  z-index: 10;
}
.app-topbar__left { display: flex; align-items: center; gap: 0.75rem; }
.app-topbar__menu { background: transparent; border: 0; padding: 0.375rem; color: var(--color-primary-800); display: inline-flex; }
@media (min-width: 1024px) { .app-topbar__menu { display: none; } }
.app-topbar__title { font-weight: 600; color: var(--color-primary-900); }

.app-topbar__right { display: flex; align-items: center; gap: 0.5rem; }
.app-user { position: relative; }
.app-user__btn {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
  padding: 0.375rem 0.625rem;
  color: var(--color-primary-800);
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}
.app-user__btn:hover { background: var(--color-surface-2); border-color: var(--color-primary-200); }
.app-user__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 1.875rem;
  width: 1.875rem;
  border-radius: 9999px;
  background: var(--color-primary-700);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.02em;
}
.app-user__name { display: none; flex-direction: column; align-items: flex-start; line-height: 1.1; }
@media (min-width: 640px) { .app-user__name { display: flex; } }
.app-user__fullname { font-size: 0.875rem; font-weight: 500; color: var(--color-primary-900); }
.app-user__role { font-size: 0.6875rem; color: var(--color-primary-500); }

.app-user__menu {
  position: absolute;
  right: 0;
  top: calc(100% + 0.5rem);
  min-width: 16rem;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 0.625rem;
  box-shadow: 0 12px 32px rgba(15, 34, 53, 0.12);
  padding: 0.5rem;
  z-index: 20;
}
.app-user__menu-head { padding: 0.5rem 0.75rem 0.75rem; border-bottom: 1px solid var(--color-border); margin-bottom: 0.25rem; }
.app-user__menu-name { font-weight: 600; color: var(--color-primary-900); font-size: 0.9375rem; }
.app-user__menu-email { color: var(--color-primary-500); font-size: 0.8125rem; margin-top: 0.125rem; }
.app-user__menu-roles { display: flex; flex-wrap: wrap; gap: 0.25rem; margin-top: 0.5rem; }
.role-pill { display: inline-flex; padding: 0.125rem 0.5rem; background: var(--color-primary-50); color: var(--color-primary-800); border-radius: 9999px; font-size: 0.6875rem; }
.app-user__menu-item {
  display: block;
  width: 100%;
  text-align: left;
  padding: 0.5rem 0.75rem;
  border-radius: 0.375rem;
  font-size: 0.9375rem;
  color: var(--color-primary-800);
  background: transparent;
  border: 0;
  cursor: pointer;
}
.app-user__menu-item:hover { background: var(--color-surface-2); }
.app-user__menu-item--danger { color: var(--color-danger); }
.app-user__menu-item--danger:hover { background: var(--color-danger-soft); }

.app-content { padding: 1.5rem 1rem 2.5rem; max-width: 80rem; margin: 0 auto; width: 100%; }
@media (min-width: 640px) { .app-content { padding: 1.75rem 1.5rem 3rem; } }
</style>

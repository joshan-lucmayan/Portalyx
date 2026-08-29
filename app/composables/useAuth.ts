import { useState, useRequestFetch, $fetch } from '#imports'
import type { SessionUser } from '#shared/types/auth'

interface SessionResponse {
  user: (SessionUser & { studentNumber: string | null }) | null
}

export function useAuth() {
  const user = useState<SessionResponse['user']>('auth:user', () => null)
  const loaded = useState<boolean>('auth:loaded', () => false)
  const loading = useState<boolean>('auth:loading', () => false)

  async function refresh(): Promise<void> {
    if (loading.value) return
    loading.value = true
    try {
      const fetcher = import.meta.server ? useRequestFetch() : $fetch
      const data = await fetcher<SessionResponse>('/api/auth/session', {
        headers: { 'cache-control': 'no-cache' },
      })
      user.value = data.user
      loaded.value = true
    } catch {
      user.value = null
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  async function logout(redirect = '/login'): Promise<void> {
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
    } finally {
      user.value = null
      await navigateTo(redirect)
    }
  }

  function hasRole(role: string | string[]): boolean {
    if (!user.value) return false
    const roles = Array.isArray(role) ? role : [role]
    return roles.some((r) => (user.value!.roles as string[]).includes(r))
  }

  const isAuthenticated = computed(() => !!user.value)

  return { user, loaded, loading, isAuthenticated, refresh, logout, hasRole }
}
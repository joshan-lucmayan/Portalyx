import { useAuth } from '~/composables/useAuth'
import { defineNuxtRouteMiddleware, navigateTo } from '#imports'

export default defineNuxtRouteMiddleware(async () => {
  const auth = useAuth()
  if (!auth.user.value) {
    await auth.refresh()
  }
  if (!auth.user.value) {
    return navigateTo('/login')
  }
  if (!auth.user.value.roles.some((r) => r === 'admin' || r === 'registrar')) {
    return navigateTo('/dashboard')
  }
})

import { createError, type H3Event } from 'h3'
import type { AuthContext, RoleKey } from '#shared/types/auth'

export function getAuth(event: H3Event): AuthContext | null {
  return event.context.auth ?? null
}

export function requireAuth(event: H3Event): AuthContext {
  const auth = event.context.auth
  if (!auth) {
    throw createError({ statusCode: 401, statusMessage: 'Authentication required' })
  }
  return auth
}

export function requireRoles(event: H3Event, roles: RoleKey | RoleKey[]): AuthContext {
  const auth = requireAuth(event)
  const required = Array.isArray(roles) ? roles : [roles]
  const has = required.some((r) => auth.roles.includes(r))
  if (!has) {
    forbidden('You do not have permission to access this resource')
  }
  return auth
}

export function hasRole(auth: AuthContext | null, role: RoleKey): boolean {
  return !!auth && auth.roles.includes(role)
}

export function isAdmin(auth: AuthContext | null): boolean {
  return hasRole(auth, 'admin')
}
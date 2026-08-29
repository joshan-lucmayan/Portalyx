import { useDb } from '../../db'
import * as schema from '../../db/schema'
import { and, eq, gt, not } from 'drizzle-orm'
import { sha256, randomToken } from '../../utils/tokens'
import { setCookie, getCookie, deleteCookie, type H3Event } from 'h3'
import type { SessionUser, RoleKey } from '#shared/types/auth'

const SESSION_COOKIE = 'portalyx_session'
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000
const RENEW_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000

export interface ResolvedSession {
  id: string
  user: SessionUser
  roles: RoleKey[]
}

function buildSessionUser(
  user: typeof schema.users.$inferSelect,
  roles: RoleKey[]
): SessionUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    middleName: user.middleName,
    lastName: user.lastName,
    fullName: [user.firstName, user.middleName, user.lastName].filter(Boolean).join(' '),
    status: user.status,
    roles,
    emailVerified: !!user.emailVerifiedAt,
    createdAt: user.createdAt.toISOString(),
  }
}

export async function createSession(
  userId: string,
  meta: { ip?: string; userAgent?: string }
): Promise<string> {
  const db = useDb()
  const token = randomToken(32)
  const tokenHash = sha256(token)
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)

  await db.insert(schema.sessions).values({
    userId,
    tokenHash,
    expiresAt,
    ip: meta.ip,
    userAgent: meta.userAgent,
  })

  return token
}

export async function resolveSession(rawToken: string): Promise<ResolvedSession | null> {
  if (!rawToken) return null
  const db = useDb()
  const tokenHash = sha256(rawToken)
  const now = new Date()

  const [row] = await db
    .select({
      sessionId: schema.sessions.id,
      expiresAt: schema.sessions.expiresAt,
      lastSeenAt: schema.sessions.lastSeenAt,
      user: schema.users,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.tokenHash, tokenHash), gt(schema.sessions.expiresAt, now)))

  if (!row) return null
  if (row.user.status === 'deactivated' || row.user.deletedAt) return null

  const rolesRows = await db
    .select({ key: schema.roles.key })
    .from(schema.userRoles)
    .innerJoin(schema.roles, eq(schema.roles.id, schema.userRoles.roleId))
    .where(eq(schema.userRoles.userId, row.user.id))

  const roles = rolesRows.map((r) => r.key as RoleKey)

  const timeUntilExpiry = row.expiresAt.getTime() - Date.now()
  if (timeUntilExpiry < RENEW_THRESHOLD_MS) {
    const newExpires = new Date(Date.now() + SESSION_TTL_MS)
    await db
      .update(schema.sessions)
      .set({ expiresAt: newExpires, lastSeenAt: new Date() })
      .where(eq(schema.sessions.id, row.sessionId))
  } else {
    await db
      .update(schema.sessions)
      .set({ lastSeenAt: new Date() })
      .where(eq(schema.sessions.id, row.sessionId))
  }

  return {
    id: row.sessionId,
    user: buildSessionUser(row.user, roles),
    roles,
  }
}

export async function destroySession(rawToken: string): Promise<void> {
  if (!rawToken) return
  const db = useDb()
  const tokenHash = sha256(rawToken)
  await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, tokenHash))
}

export async function revokeUserSessions(userId: string, exceptSessionId?: string): Promise<void> {
  const db = useDb()
  if (exceptSessionId) {
    await db
      .delete(schema.sessions)
      .where(and(eq(schema.sessions.userId, userId), not(eq(schema.sessions.id, exceptSessionId))))
  } else {
    await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId))
  }
}

export function setSessionCookie(event: H3Event, token: string): void {
  setCookie(event, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  })
}

export function clearSessionCookie(event: H3Event): void {
  deleteCookie(event, SESSION_COOKIE, { path: '/' })
}

export function readSessionCookie(event: H3Event): string | undefined {
  return getCookie(event, SESSION_COOKIE)
}
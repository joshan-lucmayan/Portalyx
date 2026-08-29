import { useDb } from '../db'
import * as schema from '../db/schema'
import { and, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import { recordAudit } from './audit/audit.service'
import { notFound } from '../utils/http'
import type { RoleKey } from '#shared/types/auth'

export type AnnouncementStatus = 'draft' | 'published' | 'archived'

function applyStatus(updates: Record<string, unknown>, to: AnnouncementStatus) {
  updates.status = to
  updates.updatedAt = new Date()
  if (to === 'published') {
    updates.publishedAt = new Date()
  } else {
    updates.publishedAt = null
  }
}

export async function listAnnouncements(filters: { status?: AnnouncementStatus | 'all' } = {}) {
  const db = useDb()
  const base = db
    .select({
      id: schema.announcements.id,
      title: schema.announcements.title,
      body: schema.announcements.body,
      audience: schema.announcements.audience,
      status: schema.announcements.status,
      pinned: schema.announcements.pinned,
      publishedAt: schema.announcements.publishedAt,
      expiresAt: schema.announcements.expiresAt,
      authorUserId: schema.announcements.authorUserId,
      authorName: sql<string | null>`${schema.users.firstName} || ' ' || ${schema.users.lastName}`,
      createdAt: schema.announcements.createdAt,
      updatedAt: schema.announcements.updatedAt,
    })
    .from(schema.announcements)
    .leftJoin(schema.users, eq(schema.users.id, schema.announcements.authorUserId))
    .orderBy(desc(schema.announcements.pinned), desc(schema.announcements.createdAt))
  if (filters.status && filters.status !== 'all') {
    return await base.where(eq(schema.announcements.status, filters.status))
  }
  return await base
}

export async function listPublishedAnnouncementsForRoles(roles: string[]) {
  const db = useDb()
  const now = new Date()
  const audiences = roles.length > 0 ? roles : ['__none__']
  const audienceMatch = or(
    sql`${schema.announcements.audience} @> ${JSON.stringify(['all'])}::jsonb`,
    ...audiences.map((r) => sql`${schema.announcements.audience} @> ${JSON.stringify([r])}::jsonb`),
  )
  return await db
    .select({
      id: schema.announcements.id,
      title: schema.announcements.title,
      body: schema.announcements.body,
      audience: schema.announcements.audience,
      pinned: schema.announcements.pinned,
      publishedAt: schema.announcements.publishedAt,
      expiresAt: schema.announcements.expiresAt,
    })
    .from(schema.announcements)
    .where(and(
      eq(schema.announcements.status, 'published'),
      or(
        isNull(schema.announcements.expiresAt),
        sql`${schema.announcements.expiresAt} > ${now.toISOString()}`,
      ),
      audienceMatch,
    ))
    .orderBy(desc(schema.announcements.pinned), desc(schema.announcements.publishedAt))
}

export async function createAnnouncement(actorUserId: string, input: {
  title: string
  body: string
  audience: string[]
  pinned: boolean
  publishNow: boolean
  expiresAt?: string | null
}) {
  const db = useDb()
  const updates: Record<string, unknown> = {}
  if (input.publishNow) applyStatus(updates, 'published')
  const _r = await db.insert(schema.announcements).values({
    title: input.title,
    body: input.body,
    audience: input.audience as never,
    pinned: input.pinned,
    authorUserId: actorUserId,
    expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    ...updates,
  }).returning()
  const row = _r[0]!
  await recordAudit({
    actorUserId,
    action: 'announcement.create',
    resourceType: 'announcement',
    resourceId: row.id,
    metadata: { title: row.title, status: row.status } as Record<string, unknown>,
  })
  return row
}

export async function updateAnnouncement(actorUserId: string, id: string, input: {
  title?: string
  body?: string
  audience?: string[]
  pinned?: boolean
  expiresAt?: string | null
}) {
  const db = useDb()
  const _r = await db.update(schema.announcements).set({
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.body !== undefined ? { body: input.body } : {}),
    ...(input.audience !== undefined ? { audience: input.audience as never } : {}),
    ...(input.pinned !== undefined ? { pinned: input.pinned } : {}),
    ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt ? new Date(input.expiresAt) : null } : {}),
    updatedAt: new Date(),
  }).where(eq(schema.announcements.id, id)).returning()
  const row = _r[0]!
  if (!row) notFound('Announcement not found')
  await recordAudit({
    actorUserId,
    action: 'announcement.update',
    resourceType: 'announcement',
    resourceId: id,
    metadata: input as Record<string, unknown>,
  })
  return row
}

export async function transitionAnnouncement(actorUserId: string, id: string, to: AnnouncementStatus) {
  const db = useDb()
  const updates: Record<string, unknown> = {}
  applyStatus(updates, to)
  const _r = await db.update(schema.announcements).set(updates).where(eq(schema.announcements.id, id)).returning()
  const row = _r[0]!
  if (!row) notFound('Announcement not found')
  await recordAudit({
    actorUserId,
    action: `announcement.${to}`,
    resourceType: 'announcement',
    resourceId: id,
  })
  return row
}

export async function deleteAnnouncement(actorUserId: string, id: string) {
  const db = useDb()
  const _r = await db.delete(schema.announcements).where(eq(schema.announcements.id, id)).returning()
  const row = _r[0]!
  if (!row) notFound('Announcement not found')
  await recordAudit({
    actorUserId,
    action: 'announcement.delete',
    resourceType: 'announcement',
    resourceId: id,
    metadata: { title: row.title } as Record<string, unknown>,
  })
  return row
}

export async function notifyRoles(roles: RoleKey[], payload: { title: string; body: string; link?: string }) {
  const db = useDb()
  if (roles.length === 0) return
  const recipients = await db
    .selectDistinct({ id: schema.users.id })
    .from(schema.users)
    .innerJoin(schema.userRoles, eq(schema.userRoles.userId, schema.users.id))
    .innerJoin(schema.roles, eq(schema.roles.id, schema.userRoles.roleId))
    .where(and(
      inArray(schema.roles.key, roles),
      isNull(schema.users.deletedAt),
      eq(schema.users.status, 'active'),
    ))
  if (recipients.length === 0) return
  await db.insert(schema.notifications).values(
    recipients.map((r) => ({
      userId: r.id,
      title: payload.title,
      body: payload.body,
      link: payload.link ?? null,
    })),
  )
}

export async function notifyUser(userId: string, payload: { title: string; body: string; link?: string }) {
  const db = useDb()
  await db.insert(schema.notifications).values({
    userId,
    title: payload.title,
    body: payload.body,
    link: payload.link ?? null,
  })
}

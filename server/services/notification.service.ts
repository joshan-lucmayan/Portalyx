import { useDb } from '../db'
import * as schema from '../db/schema'
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import { notFound } from '../utils/http'

export async function listNotifications(userId: string, options: { unreadOnly?: boolean; limit?: number } = {}) {
  const db = useDb()
  const conditions = [eq(schema.notifications.userId, userId)]
  if (options.unreadOnly) conditions.push(isNull(schema.notifications.readAt))
  const base = db
    .select({
      id: schema.notifications.id,
      title: schema.notifications.title,
      body: schema.notifications.body,
      link: schema.notifications.link,
      readAt: schema.notifications.readAt,
      createdAt: schema.notifications.createdAt,
    })
    .from(schema.notifications)
    .where(and(...conditions))
    .orderBy(desc(schema.notifications.createdAt))
    .limit(options.limit ?? 50)
  return await base
}

export async function countUnread(userId: string): Promise<number> {
  const db = useDb()
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.notifications)
    .where(and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)))
  return row?.count ?? 0
}

export async function markNotificationRead(userId: string, id: string) {
  const db = useDb()
  const _r = await db
    .update(schema.notifications)
    .set({ readAt: new Date() })
    .where(and(eq(schema.notifications.id, id), eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)))
    .returning()
  const row = _r[0]!
  if (!row) notFound('Notification not found')
  return row
}

export async function markAllNotificationsRead(userId: string) {
  const db = useDb()
  await db
    .update(schema.notifications)
    .set({ readAt: new Date() })
    .where(and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)))
}

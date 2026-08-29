import { useDb } from '../db'
import * as schema from '../db/schema'
import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { recordAudit } from './audit/audit.service'
import { notFound, unprocessable } from '../utils/http'

export interface UserListRow {
  id: string
  email: string
  firstName: string
  middleName: string | null
  lastName: string
  status: string
  emailVerified: boolean
  roles: string[]
  createdAt: string
  lastLoginAt: string | null
}

export async function listUsers(filters: { search?: string; role?: string; status?: string } = {}) {
  const db = useDb()
  const conditions = []
  if (filters.search) {
    const term = `%${filters.search.toLowerCase()}%`
    conditions.push(sql`(LOWER(${schema.users.email}) LIKE ${term} OR LOWER(${schema.users.firstName}) LIKE ${term} OR LOWER(${schema.users.lastName}) LIKE ${term})`)
  }
  if (filters.status) conditions.push(eq(schema.users.status, filters.status as never))
  if (filters.role) {
    const [roleRow] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, filters.role))
    if (roleRow) conditions.push(sql`EXISTS (SELECT 1 FROM ${schema.userRoles} ur WHERE ur.user_id = ${schema.users.id} AND ur.role_id = ${roleRow.id})`)
  }
  const base = db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      firstName: schema.users.firstName,
      middleName: schema.users.middleName,
      lastName: schema.users.lastName,
      status: schema.users.status,
      emailVerifiedAt: schema.users.emailVerifiedAt,
      createdAt: schema.users.createdAt,
      lastLoginAt: schema.users.lastLoginAt,
    })
    .from(schema.users)
    .where(and(sql`${schema.users.deletedAt} IS NULL`, ...conditions))
    .orderBy(desc(schema.users.createdAt))
    .limit(200)
  const users = await base

  const ids = users.map((u) => u.id)
  let roleRows: { userId: string; key: string }[] = []
  if (ids.length > 0) {
    roleRows = await db
      .select({ userId: schema.userRoles.userId, key: schema.roles.key })
      .from(schema.userRoles)
      .innerJoin(schema.roles, eq(schema.roles.id, schema.userRoles.roleId))
      .where(inArray(schema.userRoles.userId, ids))
  }
  const rolesByUser = new Map<string, string[]>()
  for (const r of roleRows) {
    const list = rolesByUser.get(r.userId) ?? []
    list.push(r.key)
    rolesByUser.set(r.userId, list)
  }
  return users.map((u) => ({
    id: u.id,
    email: u.email,
    firstName: u.firstName,
    middleName: u.middleName,
    lastName: u.lastName,
    status: u.status,
    emailVerified: !!u.emailVerifiedAt,
    roles: rolesByUser.get(u.id) ?? [],
    createdAt: u.createdAt.toISOString(),
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
  }))
}

export async function getUserDetail(id: string) {
  const db = useDb()
  const [user] = await db
    .select()
    .from(schema.users)
    .where(and(eq(schema.users.id, id), sql`${schema.users.deletedAt} IS NULL`))
  if (!user) notFound('User not found')
  const roleRows = await db
    .select({ key: schema.roles.key })
    .from(schema.userRoles)
    .innerJoin(schema.roles, eq(schema.roles.id, schema.userRoles.roleId))
    .where(eq(schema.userRoles.userId, id))
  const [student] = await db.select().from(schema.studentProfiles).where(eq(schema.studentProfiles.userId, id))
  const [teacher] = await db.select().from(schema.teacherProfiles).where(eq(schema.teacherProfiles.userId, id))
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    middleName: user.middleName,
    lastName: user.lastName,
    status: user.status,
    emailVerified: !!user.emailVerifiedAt,
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    roles: roleRows.map((r) => r.key),
    student: student ?? null,
    teacher: teacher ?? null,
  }
}

export async function updateUser(actorUserId: string, id: string, input: {
  firstName?: string
  middleName?: string | null
  lastName?: string
  status?: string
  roles?: string[]
}) {
  const db = useDb()
  if (id === actorUserId && input.status && input.status !== 'active') {
    unprocessable('You cannot deactivate your own account.')
  }
  const _r = await db.update(schema.users).set({
    ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
    ...(input.middleName !== undefined ? { middleName: input.middleName } : {}),
    ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
    ...(input.status !== undefined ? { status: input.status as never } : {}),
    updatedAt: new Date(),
  }).where(eq(schema.users.id, id)).returning()
  const user = _r[0]!
  if (!user) notFound('User not found')

  const removedRoles: string[] = []
  if (input.roles !== undefined) {
    const roleRows = await db.select({ id: schema.roles.id, key: schema.roles.key }).from(schema.roles)
    const keyToId = new Map(roleRows.map((r) => [r.key, r.id]))
    const targetIds = new Set(input.roles.map((r) => keyToId.get(r)!).filter(Boolean))
    const existingRoles = await db
      .select({ roleId: schema.userRoles.roleId, key: schema.roles.key })
      .from(schema.userRoles)
      .innerJoin(schema.roles, eq(schema.roles.id, schema.userRoles.roleId))
      .where(eq(schema.userRoles.userId, id))
    for (const existing of existingRoles) {
      if (!targetIds.has(existing.roleId)) {
        await db.delete(schema.userRoles).where(and(eq(schema.userRoles.userId, id), eq(schema.userRoles.roleId, existing.roleId)))
        removedRoles.push(existing.key)
      }
    }
    for (const targetId of targetIds) {
      const [dup] = await db
        .select({ userId: schema.userRoles.userId })
        .from(schema.userRoles)
        .where(and(eq(schema.userRoles.userId, id), eq(schema.userRoles.roleId, targetId)))
        .limit(1)
      if (!dup) {
        await db.insert(schema.userRoles).values({ userId: id, roleId: targetId, assignedBy: actorUserId })
      }
    }
  }

  await recordAudit({
    actorUserId,
    action: 'user.update',
    resourceType: 'user',
    resourceId: id,
    metadata: {
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.roles !== undefined ? { roles: input.roles, removedRoles } : {}),
    } as Record<string, unknown>,
  })
  return await getUserDetail(id)
}

export interface AuditLogRow {
  id: string
  actorUserId: string | null
  actorName: string | null
  action: string
  resourceType: string | null
  resourceId: string | null
  metadata: unknown
  ip: string | null
  createdAt: string
}

export async function listAuditLogs(filters: { action?: string; resourceType?: string; search?: string; limit?: number } = {}) {
  const db = useDb()
  const conditions = []
  if (filters.action) conditions.push(eq(schema.auditLogs.action, filters.action))
  if (filters.resourceType) conditions.push(eq(schema.auditLogs.resourceType, filters.resourceType))
  if (filters.search) {
    const term = `%${filters.search.toLowerCase()}%`
    conditions.push(sql`(LOWER(${schema.auditLogs.action}) LIKE ${term} OR LOWER(${schema.users.firstName}) LIKE ${term} OR LOWER(${schema.users.lastName}) LIKE ${term} OR COALESCE(LOWER(${schema.auditLogs.resourceType}), '') LIKE ${term})`)
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined
  const base = db
    .select({
      id: schema.auditLogs.id,
      actorUserId: schema.auditLogs.actorUserId,
      actorName: sql<string | null>`${schema.users.firstName} || ' ' || ${schema.users.lastName}`,
      action: schema.auditLogs.action,
      resourceType: schema.auditLogs.resourceType,
      resourceId: schema.auditLogs.resourceId,
      metadata: schema.auditLogs.metadata,
      ip: schema.auditLogs.ip,
      createdAt: schema.auditLogs.createdAt,
    })
    .from(schema.auditLogs)
    .leftJoin(schema.users, eq(schema.users.id, schema.auditLogs.actorUserId))
    .orderBy(desc(schema.auditLogs.createdAt))
    .limit(filters.limit ?? 100)
  const rows = where ? await base.where(where) : await base
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))
}

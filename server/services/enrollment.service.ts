import { useDb } from '../db'
import * as schema from '../db/schema'
import { and, asc, desc, eq, inArray, ne, sql } from 'drizzle-orm'
import { recordAudit } from './audit/audit.service'
import { conflict, forbidden, notFound, unprocessable } from '../utils/http'
import { notifyUser } from './announcement.service'

export type EnrollmentStatus = 'pending' | 'under_review' | 'approved' | 'enrolled' | 'rejected' | 'cancelled' | 'completed'

const TRANSITIONS: Record<EnrollmentStatus, EnrollmentStatus[]> = {
  pending: ['under_review', 'approved', 'enrolled', 'rejected', 'cancelled'],
  under_review: ['approved', 'enrolled', 'rejected', 'cancelled'],
  approved: ['enrolled', 'rejected', 'cancelled'],
  enrolled: ['completed', 'cancelled'],
  rejected: [],
  cancelled: [],
  completed: [],
}

function isLegalTransition(from: EnrollmentStatus, to: EnrollmentStatus): boolean {
  return TRANSITIONS[from].includes(to)
}

function assertStaff(roles: string[]): void {
  if (!roles.includes('registrar') && !roles.includes('admin')) {
    forbidden('Only a registrar or administrator can manage enrollments.')
  }
}

async function assertSectionHasCapacity(sectionId: string, excludeEnrollmentId?: string): Promise<void> {
  const db = useDb()
  const [section] = await db
    .select({ id: schema.sections.id, capacity: schema.sections.capacity })
    .from(schema.sections)
    .where(eq(schema.sections.id, sectionId))
  if (!section) notFound('Section not found')

  const conditions = [
    eq(schema.enrollments.sectionId, sectionId),
    inArray(schema.enrollments.status, ['enrolled']),
  ]
  if (excludeEnrollmentId) {
    conditions.push(ne(schema.enrollments.id, excludeEnrollmentId))
  }
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.enrollments)
    .where(and(...conditions))
  const occupied = row?.count ?? 0
  if (occupied >= section.capacity) {
    unprocessable('This section is already at full capacity.')
  }
}

export async function listEnrollments(filters: {
  status?: EnrollmentStatus | 'all' | 'open'
  academicYearId?: string
  gradeLevelId?: string
  sectionId?: string
  search?: string
} = {}) {
  const db = useDb()
  const conditions = []
  if (filters.status === 'open') {
    conditions.push(inArray(schema.enrollments.status, ['pending', 'under_review', 'approved']))
  } else if (filters.status && filters.status !== 'all') {
    conditions.push(eq(schema.enrollments.status, filters.status))
  }
  if (filters.academicYearId) conditions.push(eq(schema.enrollments.academicYearId, filters.academicYearId))
  if (filters.gradeLevelId) conditions.push(eq(schema.enrollments.gradeLevelId, filters.gradeLevelId))
  if (filters.sectionId) conditions.push(eq(schema.enrollments.sectionId, filters.sectionId))
  if (filters.search) {
    const term = `%${filters.search.toLowerCase()}%`
    conditions.push(sql`(LOWER(${schema.users.firstName}) LIKE ${term} OR LOWER(${schema.users.lastName}) LIKE ${term} OR LOWER(${schema.users.email}) LIKE ${term} OR COALESCE(LOWER(${schema.studentProfiles.studentNumber}), '') LIKE ${term})`)
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined
  const base = db
    .select({
      id: schema.enrollments.id,
      studentUserId: schema.enrollments.studentUserId,
      studentName: sql<string>`${schema.users.firstName} || ' ' || COALESCE(${schema.users.middleName} || ' ', '') || ${schema.users.lastName}`,
      studentEmail: schema.users.email,
      studentNumber: schema.studentProfiles.studentNumber,
      academicYearId: schema.enrollments.academicYearId,
      academicYearName: schema.academicYears.name,
      gradeLevelId: schema.enrollments.gradeLevelId,
      gradeLevelName: schema.gradeLevels.name,
      sectionId: schema.enrollments.sectionId,
      sectionName: schema.sections.name,
      status: schema.enrollments.status,
      applicationId: schema.enrollments.applicationId,
      enrolledAt: schema.enrollments.enrolledAt,
      completedAt: schema.enrollments.completedAt,
      createdAt: schema.enrollments.createdAt,
      updatedAt: schema.enrollments.updatedAt,
    })
    .from(schema.enrollments)
    .leftJoin(schema.users, eq(schema.users.id, schema.enrollments.studentUserId))
    .leftJoin(schema.studentProfiles, eq(schema.studentProfiles.userId, schema.enrollments.studentUserId))
    .leftJoin(schema.academicYears, eq(schema.academicYears.id, schema.enrollments.academicYearId))
    .leftJoin(schema.gradeLevels, eq(schema.gradeLevels.id, schema.enrollments.gradeLevelId))
    .leftJoin(schema.sections, eq(schema.sections.id, schema.enrollments.sectionId))
    .orderBy(desc(schema.enrollments.createdAt))
  return where ? await base.where(where) : await base
}

export async function getEnrollment(id: string) {
  const db = useDb()
  const [row] = await db
    .select({
      id: schema.enrollments.id,
      studentUserId: schema.enrollments.studentUserId,
      studentName: sql<string>`${schema.users.firstName} || ' ' || COALESCE(${schema.users.middleName} || ' ', '') || ${schema.users.lastName}`,
      studentEmail: schema.users.email,
      studentNumber: schema.studentProfiles.studentNumber,
      academicYearId: schema.enrollments.academicYearId,
      academicYearName: schema.academicYears.name,
      gradeLevelId: schema.enrollments.gradeLevelId,
      gradeLevelName: schema.gradeLevels.name,
      sectionId: schema.enrollments.sectionId,
      sectionName: schema.sections.name,
      status: schema.enrollments.status,
      applicationId: schema.enrollments.applicationId,
      decisionNote: schema.enrollments.decisionNote,
      decidedByUserId: schema.enrollments.decidedByUserId,
      enrolledAt: schema.enrollments.enrolledAt,
      completedAt: schema.enrollments.completedAt,
      createdAt: schema.enrollments.createdAt,
      updatedAt: schema.enrollments.updatedAt,
    })
    .from(schema.enrollments)
    .leftJoin(schema.users, eq(schema.users.id, schema.enrollments.studentUserId))
    .leftJoin(schema.studentProfiles, eq(schema.studentProfiles.userId, schema.enrollments.studentUserId))
    .leftJoin(schema.academicYears, eq(schema.academicYears.id, schema.enrollments.academicYearId))
    .leftJoin(schema.gradeLevels, eq(schema.gradeLevels.id, schema.enrollments.gradeLevelId))
    .leftJoin(schema.sections, eq(schema.sections.id, schema.enrollments.sectionId))
    .where(eq(schema.enrollments.id, id))
  if (!row) return null

  const events = await db
    .select({
      id: schema.enrollmentEvents.id,
      fromStatus: schema.enrollmentEvents.fromStatus,
      toStatus: schema.enrollmentEvents.toStatus,
      note: schema.enrollmentEvents.note,
      actorUserId: schema.enrollmentEvents.actorUserId,
      actorName: sql<string | null>`${schema.users.firstName} || ' ' || ${schema.users.lastName}`,
      createdAt: schema.enrollmentEvents.createdAt,
    })
    .from(schema.enrollmentEvents)
    .leftJoin(schema.users, eq(schema.users.id, schema.enrollmentEvents.actorUserId))
    .where(eq(schema.enrollmentEvents.enrollmentId, id))
    .orderBy(asc(schema.enrollmentEvents.createdAt))

  return { ...row, events }
}

export async function listMyEnrollments(studentUserId: string) {
  const db = useDb()
  return await db
    .select({
      id: schema.enrollments.id,
      status: schema.enrollments.status,
      academicYearId: schema.enrollments.academicYearId,
      academicYearName: schema.academicYears.name,
      gradeLevelId: schema.enrollments.gradeLevelId,
      gradeLevelName: schema.gradeLevels.name,
      sectionId: schema.enrollments.sectionId,
      sectionName: schema.sections.name,
      enrolledAt: schema.enrollments.enrolledAt,
      completedAt: schema.enrollments.completedAt,
      createdAt: schema.enrollments.createdAt,
    })
    .from(schema.enrollments)
    .leftJoin(schema.academicYears, eq(schema.academicYears.id, schema.enrollments.academicYearId))
    .leftJoin(schema.gradeLevels, eq(schema.gradeLevels.id, schema.enrollments.gradeLevelId))
    .leftJoin(schema.sections, eq(schema.sections.id, schema.enrollments.sectionId))
    .where(eq(schema.enrollments.studentUserId, studentUserId))
    .orderBy(desc(schema.enrollments.createdAt))
}

export async function countEnrollmentsByStatus() {
  const db = useDb()
  const rows = await db
    .select({
      status: schema.enrollments.status,
      count: sql<number>`count(*)::int`,
    })
    .from(schema.enrollments)
    .groupBy(schema.enrollments.status)
  const out: Record<string, number> = {}
  for (const r of rows) out[r.status] = r.count
  return out
}

export async function createEnrollment(actorUserId: string, actorRoles: string[], input: {
  applicationId?: string | null
  studentUserId?: string | null
  academicYearId: string
  gradeLevelId: string
  sectionId?: string | null
  note?: string | null
}) {
  assertStaff(actorRoles)
  const db = useDb()

  let studentUserId = input.studentUserId ?? null
  const sourceApplicationId: string | null = input.applicationId ?? null
  let gradeLevelId = input.gradeLevelId
  let academicYearId = input.academicYearId

  if (input.applicationId) {
    const [app] = await db
      .select()
      .from(schema.registrationApplications)
      .where(eq(schema.registrationApplications.id, input.applicationId))
    if (!app) notFound('Application not found')
    if (app.status !== 'approved') {
      unprocessable('Only an approved application can be enrolled.')
    }
    studentUserId = app.userId
    academicYearId = app.academicYearId
    if (app.intendedGradeLevelId) gradeLevelId = app.intendedGradeLevelId
  }

  if (!studentUserId) unprocessable('A student is required to create an enrollment.')

  const [existing] = await db
    .select({ id: schema.enrollments.id })
    .from(schema.enrollments)
    .where(and(
      eq(schema.enrollments.studentUserId, studentUserId),
      eq(schema.enrollments.academicYearId, academicYearId),
      sql`${schema.enrollments.status} NOT IN ('rejected','cancelled')`,
    ))
    .limit(1)
  if (existing) conflict('This student already has an active enrollment for the academic year.')

  return await db.transaction(async (tx) => {
    const _r = await tx.insert(schema.enrollments).values({
      studentUserId,
      academicYearId,
      gradeLevelId,
      sectionId: input.sectionId ?? null,
      status: 'pending',
      applicationId: sourceApplicationId,
      decidedByUserId: actorUserId,
      decisionNote: input.note ?? null,
    }).returning()
    const row = _r[0]!
    await tx.insert(schema.enrollmentEvents).values({
      enrollmentId: row.id,
      fromStatus: null,
      toStatus: 'pending',
      actorUserId,
      note: input.note ?? 'Enrollment record created',
    })
    await recordAudit({
      actorUserId,
      action: 'enrollment.create',
      resourceType: 'enrollment',
      resourceId: row.id,
      metadata: { studentUserId, academicYearId, gradeLevelId } as Record<string, unknown>,
    })
    return row
  })
}

export async function transitionEnrollment(
  actorUserId: string,
  actorRoles: string[],
  enrollmentId: string,
  input: {
    toStatus: EnrollmentStatus
    note?: string | null
    sectionId?: string | null
  },
) {
  assertStaff(actorRoles)
  const db = useDb()
  const [existing] = await db
    .select()
    .from(schema.enrollments)
    .where(eq(schema.enrollments.id, enrollmentId))
  if (!existing) notFound('Enrollment not found')

  const from = existing.status as EnrollmentStatus
  const to = input.toStatus
  if (!isLegalTransition(from, to)) {
    unprocessable(`Cannot transition enrollment from "${from}" to "${to}".`)
  }

  const updates: Record<string, unknown> = {
    status: to,
    updatedAt: new Date(),
  }
  if (input.sectionId !== undefined && input.sectionId !== null) {
    const [section] = await db
      .select()
      .from(schema.sections)
      .where(and(
        eq(schema.sections.id, input.sectionId),
        eq(schema.sections.academicYearId, existing.academicYearId),
      ))
    if (!section) unprocessable('The selected section is not part of this academic year.')
    updates.sectionId = section.id
  }
  if (input.sectionId === null && (to === 'pending' || to === 'cancelled')) {
    updates.sectionId = null
  }
  if (to === 'enrolled') {
    const targetSectionId = input.sectionId ?? existing.sectionId ?? null
    if (targetSectionId) {
      await assertSectionHasCapacity(targetSectionId, existing.id)
    }
    updates.sectionId = targetSectionId
    updates.enrolledAt = new Date()
  }
  if (to === 'completed') {
    updates.completedAt = new Date()
  }
  if (input.note !== undefined) updates.decisionNote = input.note

  const updated = await db.transaction(async (tx) => {
    const _r = await tx
      .update(schema.enrollments)
      .set(updates)
      .where(eq(schema.enrollments.id, enrollmentId))
      .returning()
    const updated = _r[0]!

    await tx.insert(schema.enrollmentEvents).values({
      enrollmentId,
      fromStatus: from,
      toStatus: to,
      actorUserId,
      note: input.note ?? null,
    })

    await recordAudit({
      actorUserId,
      action: `enrollment.${to}`,
      resourceType: 'enrollment',
      resourceId: enrollmentId,
      metadata: { from, to, note: input.note ?? null, sectionId: input.sectionId ?? null } as Record<string, unknown>,
    })

    return updated
  })

  const TITLES: Partial<Record<EnrollmentStatus, string>> = {
    enrolled: 'You are enrolled',
    completed: 'Enrollment completed',
    rejected: 'Enrollment update',
    cancelled: 'Enrollment update',
  }
  if (TITLES[to]) {
    const note = input.note?.trim() || null
    await notifyUser(existing.studentUserId, {
      title: TITLES[to]!,
      body: note
        ? `Your enrollment was marked "${to}": ${note}`
        : `Your enrollment status is now "${to}".`,
      link: '/dashboard/enroll',
    })
  }

  return updated
}

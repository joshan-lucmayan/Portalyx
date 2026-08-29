import { useDb } from '../db'
import * as schema from '../db/schema'
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
import { recordAudit } from './audit/audit.service'
import { conflict, forbidden, notFound, unprocessable } from '../utils/http'
import type { ApplicationCreate, ApplicationTransition } from '../schemas/registration.schema'
import { listAcademicYears } from './academic.service'
import { notifyRoles, notifyUser } from './announcement.service'

export type RegistrationStatus = 'draft' | 'submitted' | 'under_review' | 'needs_information' | 'approved' | 'rejected' | 'withdrawn'

const TRANSITIONS: Record<RegistrationStatus, RegistrationStatus[]> = {
  draft: ['submitted', 'withdrawn'],
  submitted: ['under_review', 'approved', 'rejected', 'needs_information', 'withdrawn'],
  under_review: ['approved', 'rejected', 'needs_information', 'withdrawn'],
  needs_information: ['submitted', 'under_review', 'rejected', 'withdrawn'],
  approved: ['rejected'],
  rejected: [],
  withdrawn: [],
}

function isLegalTransition(from: RegistrationStatus, to: RegistrationStatus): boolean {
  if (TRANSITIONS[from].includes(to)) return true
  return false
}

export interface ApplicationListItem {
  id: string
  userId: string
  applicantName: string
  applicantEmail: string
  academicYearId: string
  academicYearName: string | null
  intendedGradeLevelId: string | null
  intendedGradeLevelName: string | null
  status: RegistrationStatus
  submittedAt: string | null
  reviewedAt: string | null
  reviewNote: string | null
  reviewedByUserId: string | null
  createdAt: string
  updatedAt: string
}

export async function listApplicationsForRegistrar(filters: {
  status?: RegistrationStatus | 'all' | 'open'
  academicYearId?: string
  gradeLevelId?: string
  search?: string
} = {}) {
  const db = useDb()
  const conditions = []
  if (filters.status === 'open') {
    conditions.push(inArray(schema.registrationApplications.status, ['submitted', 'under_review', 'needs_information']))
  } else if (filters.status && filters.status !== 'all') {
    conditions.push(eq(schema.registrationApplications.status, filters.status))
  }
  if (filters.academicYearId) conditions.push(eq(schema.registrationApplications.academicYearId, filters.academicYearId))
  if (filters.gradeLevelId) conditions.push(eq(schema.registrationApplications.intendedGradeLevelId, filters.gradeLevelId))
  if (filters.search) {
    const term = `%${filters.search.toLowerCase()}%`
    conditions.push(sql`(LOWER(${schema.users.firstName}) LIKE ${term} OR LOWER(${schema.users.lastName}) LIKE ${term} OR LOWER(${schema.users.email}) LIKE ${term})`)
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined
  const base = db
    .select({
      id: schema.registrationApplications.id,
      userId: schema.registrationApplications.userId,
      applicantName: sql<string>`${schema.users.firstName} || ' ' || COALESCE(${schema.users.middleName} || ' ', '') || ${schema.users.lastName}`,
      applicantEmail: schema.users.email,
      academicYearId: schema.registrationApplications.academicYearId,
      academicYearName: schema.academicYears.name,
      intendedGradeLevelId: schema.registrationApplications.intendedGradeLevelId,
      intendedGradeLevelName: schema.gradeLevels.name,
      status: schema.registrationApplications.status,
      submittedAt: schema.registrationApplications.submittedAt,
      reviewedAt: schema.registrationApplications.reviewedAt,
      reviewNote: schema.registrationApplications.reviewNote,
      reviewedByUserId: schema.registrationApplications.reviewedByUserId,
      createdAt: schema.registrationApplications.createdAt,
      updatedAt: schema.registrationApplications.updatedAt,
    })
    .from(schema.registrationApplications)
    .leftJoin(schema.users, eq(schema.users.id, schema.registrationApplications.userId))
    .leftJoin(schema.academicYears, eq(schema.academicYears.id, schema.registrationApplications.academicYearId))
    .leftJoin(schema.gradeLevels, eq(schema.gradeLevels.id, schema.registrationApplications.intendedGradeLevelId))
    .orderBy(desc(schema.registrationApplications.createdAt))
  return where ? await base.where(where) : await base
}

export async function listMyApplications(userId: string) {
  const db = useDb()
  return await db
    .select({
      id: schema.registrationApplications.id,
      status: schema.registrationApplications.status,
      submittedAt: schema.registrationApplications.submittedAt,
      reviewedAt: schema.registrationApplications.reviewedAt,
      reviewNote: schema.registrationApplications.reviewNote,
      academicYearId: schema.registrationApplications.academicYearId,
      academicYearName: schema.academicYears.name,
      intendedGradeLevelId: schema.registrationApplications.intendedGradeLevelId,
      intendedGradeLevelName: schema.gradeLevels.name,
      createdAt: schema.registrationApplications.createdAt,
    })
    .from(schema.registrationApplications)
    .leftJoin(schema.academicYears, eq(schema.academicYears.id, schema.registrationApplications.academicYearId))
    .leftJoin(schema.gradeLevels, eq(schema.gradeLevels.id, schema.registrationApplications.intendedGradeLevelId))
    .where(eq(schema.registrationApplications.userId, userId))
    .orderBy(desc(schema.registrationApplications.createdAt))
}

export async function getApplication(id: string) {
  const db = useDb()
  const [row] = await db
    .select({
      id: schema.registrationApplications.id,
      userId: schema.registrationApplications.userId,
      applicantName: sql<string>`${schema.users.firstName} || ' ' || COALESCE(${schema.users.middleName} || ' ', '') || ${schema.users.lastName}`,
      applicantEmail: schema.users.email,
      academicYearId: schema.registrationApplications.academicYearId,
      academicYearName: schema.academicYears.name,
      intendedGradeLevelId: schema.registrationApplications.intendedGradeLevelId,
      intendedGradeLevelName: schema.gradeLevels.name,
      status: schema.registrationApplications.status,
      submittedAt: schema.registrationApplications.submittedAt,
      reviewedAt: schema.registrationApplications.reviewedAt,
      reviewNote: schema.registrationApplications.reviewNote,
      reviewedByUserId: schema.registrationApplications.reviewedByUserId,
      decidedAt: schema.registrationApplications.decidedAt,
      createdAt: schema.registrationApplications.createdAt,
      updatedAt: schema.registrationApplications.updatedAt,
    })
    .from(schema.registrationApplications)
    .leftJoin(schema.users, eq(schema.users.id, schema.registrationApplications.userId))
    .leftJoin(schema.academicYears, eq(schema.academicYears.id, schema.registrationApplications.academicYearId))
    .leftJoin(schema.gradeLevels, eq(schema.gradeLevels.id, schema.registrationApplications.intendedGradeLevelId))
    .where(eq(schema.registrationApplications.id, id))
  if (!row) return null

  const [profile] = await db
    .select()
    .from(schema.studentProfiles)
    .where(eq(schema.studentProfiles.userId, row.userId))

  const history = await db
    .select({
      id: schema.registrationStatusHistory.id,
      fromStatus: schema.registrationStatusHistory.fromStatus,
      toStatus: schema.registrationStatusHistory.toStatus,
      note: schema.registrationStatusHistory.note,
      actorUserId: schema.registrationStatusHistory.actorUserId,
      actorName: sql<string | null>`${schema.users.firstName} || ' ' || ${schema.users.lastName}`,
      createdAt: schema.registrationStatusHistory.createdAt,
    })
    .from(schema.registrationStatusHistory)
    .leftJoin(schema.users, eq(schema.users.id, schema.registrationStatusHistory.actorUserId))
    .where(eq(schema.registrationStatusHistory.applicationId, id))
    .orderBy(asc(schema.registrationStatusHistory.createdAt))

  return { ...row, profile: profile ?? null, history }
}

export async function submitApplication(actorUserId: string, input: ApplicationCreate) {
  const db = useDb()
  const years = await listAcademicYears()
  const year = years.find((y) => y.id === input.academicYearId)
  if (!year) unprocessable('Invalid academic year.')

  const [open] = await db
    .select()
    .from(schema.registrationApplications)
    .where(and(
      eq(schema.registrationApplications.userId, actorUserId),
      eq(schema.registrationApplications.academicYearId, input.academicYearId),
      sql`${schema.registrationApplications.status} NOT IN ('rejected','withdrawn')`,
    ))
  if (open) conflict('You already have an open application for this academic year.')

  if (input.profile) {
    await db
      .update(schema.studentProfiles)
      .set({
        ...(input.profile.dateOfBirth ? { dateOfBirth: new Date(input.profile.dateOfBirth) } : {}),
        ...(input.profile.contactNumber !== undefined ? { contactNumber: input.profile.contactNumber } : {}),
        ...(input.profile.address !== undefined ? { address: input.profile.address } : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.studentProfiles.userId, actorUserId))
  }

  const row = await db.transaction(async (tx) => {
    const _r = await tx
      .insert(schema.registrationApplications)
      .values({
        userId: actorUserId,
        academicYearId: input.academicYearId,
        intendedGradeLevelId: input.intendedGradeLevelId ?? null,
        status: 'submitted',
        submittedAt: new Date(),
      })
      .returning()
    const row = _r[0]!
    await tx.insert(schema.registrationStatusHistory).values({
      applicationId: row.id,
      fromStatus: null,
      toStatus: 'submitted',
      actorUserId,
      note: 'Application submitted',
    })
    await recordAudit({ actorUserId, action: 'registration.submit', resourceType: 'registration_application', resourceId: row.id })
    return row
  })

  await notifyRoles(['registrar', 'admin'], {
    title: 'New registration application',
    body: 'A new registration application was submitted and is awaiting review.',
    link: '/dashboard/admin/registrations',
  })

  return row
}

export async function transitionApplication(
  actorUserId: string,
  actorRoles: string[],
  applicationId: string,
  input: ApplicationTransition,
) {
  const db = useDb()
  const [existing] = await db
    .select()
    .from(schema.registrationApplications)
    .where(eq(schema.registrationApplications.id, applicationId))
  if (!existing) notFound('Application not found')

  const from = existing.status as RegistrationStatus
  const to = input.toStatus as RegistrationStatus
  if (!isLegalTransition(from, to)) {
    unprocessable(`Cannot transition from "${from}" to "${to}".`)
  }

  if (to === 'withdrawn' && existing.userId !== actorUserId) {
    forbidden('Only the applicant can withdraw their own application.')
  }
  if (to === 'approved' && !actorRoles.includes('registrar') && !actorRoles.includes('admin')) {
    forbidden('Only a registrar or administrator can approve applications.')
  }
  if ((to === 'rejected' || to === 'needs_information' || to === 'under_review') &&
      !actorRoles.includes('registrar') && !actorRoles.includes('admin')) {
    forbidden('Only a registrar or administrator can perform this action.')
  }

  if (to === 'needs_information' && (!input.note || input.note.trim().length === 0)) {
    unprocessable('A note is required when requesting more information.')
  }
  if (to === 'approved' && !input.note) {
    // allowed but recommended
  }

  if (input.assignedStudentNumber) {
    const [dup] = await db
      .select({ id: schema.studentProfiles.id })
      .from(schema.studentProfiles)
      .where(eq(schema.studentProfiles.studentNumber, input.assignedStudentNumber))
      .limit(1)
    if (dup && dup.id !== existing.userId) conflict('That student number is already in use.')
  }

  const updated = await db.transaction(async (tx) => {
    const isDecided = to === 'approved' || to === 'rejected'
    const isReviewed = to === 'under_review' || to === 'needs_information' || isDecided

    const updates: Record<string, unknown> = {
      status: to,
      updatedAt: new Date(),
    }
    if (isReviewed) {
      updates.reviewedByUserId = actorUserId
      updates.reviewedAt = new Date()
      if (input.note !== undefined) updates.reviewNote = input.note
    }
    if (isDecided) {
      updates.decidedAt = new Date()
    }
    if (input.intendedGradeLevelId !== undefined) {
      updates.intendedGradeLevelId = input.intendedGradeLevelId
    }

    const _r = await tx
      .update(schema.registrationApplications)
      .set(updates)
      .where(eq(schema.registrationApplications.id, applicationId))
      .returning()
    const updated = _r[0]!

    if (input.assignedStudentNumber || to === 'approved') {
      await tx
        .update(schema.studentProfiles)
        .set({
          ...(input.assignedStudentNumber ? { studentNumber: input.assignedStudentNumber } : {}),
          updatedAt: new Date(),
        })
        .where(eq(schema.studentProfiles.userId, existing.userId))
    }

    await tx.insert(schema.registrationStatusHistory).values({
      applicationId,
      fromStatus: from,
      toStatus: to,
      actorUserId,
      note: input.note ?? null,
    })

    await recordAudit({
      actorUserId,
      action: `registration.${to}`,
      resourceType: 'registration_application',
      resourceId: applicationId,
      metadata: { from, to, note: input.note ?? null } as Record<string, unknown>,
    })

    return updated
  })

  const NOTIFICATION_TITLES: Partial<Record<RegistrationStatus, string>> = {
    approved: 'Application approved',
    rejected: 'Application update',
    needs_information: 'More information needed',
  }
  if (NOTIFICATION_TITLES[to]) {
    const note = input.note?.trim() || null
    await notifyUser(existing.userId, {
      title: NOTIFICATION_TITLES[to]!,
      body: note
        ? `Your registration application was marked "${to.replaceAll('_', ' ')}": ${note}`
        : `Your registration application status is now "${to.replaceAll('_', ' ')}".`,
      link: '/dashboard/enroll',
    })
  }

  return updated
}

export async function countApplicationsByStatus() {
  const db = useDb()
  const rows = await db
    .select({
      status: schema.registrationApplications.status,
      count: sql<number>`count(*)::int`,
    })
    .from(schema.registrationApplications)
    .groupBy(schema.registrationApplications.status)
  const out: Record<string, number> = {}
  for (const r of rows) out[r.status] = r.count
  return out
}

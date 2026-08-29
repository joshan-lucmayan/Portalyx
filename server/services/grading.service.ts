import { useDb } from '../db'
import * as schema from '../db/schema'
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
import { recordAudit } from './audit/audit.service'
import { conflict, forbidden, notFound, pgErrorCode, unprocessable } from '../utils/http'

export type GradeSheetStatus = 'draft' | 'submitted' | 'reviewed' | 'finalized' | 'locked'

export interface GradeComponentRow {
  id: string
  code: string
  name: string
  defaultWeight: number
  sortOrder: number
  isActive: boolean
}

export async function listGradeComponents(activeOnly = false) {
  const db = useDb()
  const base = db
    .select({
      id: schema.gradeComponents.id,
      code: schema.gradeComponents.code,
      name: schema.gradeComponents.name,
      defaultWeight: sql<number>`${schema.gradeComponents.defaultWeight}::float8`,
      sortOrder: schema.gradeComponents.sortOrder,
      isActive: schema.gradeComponents.isActive,
    })
    .from(schema.gradeComponents)
    .orderBy(asc(schema.gradeComponents.sortOrder))
  if (activeOnly) return await base.where(eq(schema.gradeComponents.isActive, true))
  return await base
}

export async function createGradeComponent(actorUserId: string, input: {
  code: string
  name: string
  defaultWeight: number
  sortOrder: number
  isActive: boolean
}) {
  const db = useDb()
  try {
    const _r = await db.insert(schema.gradeComponents).values({
      code: input.code,
      name: input.name,
      defaultWeight: input.defaultWeight.toFixed(2),
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    }).returning()
    const row = _r[0]!
    await recordAudit({
      actorUserId,
      action: 'grade_component.create',
      resourceType: 'grade_component',
      resourceId: row.id,
      metadata: { code: row.code, weight: row.defaultWeight } as Record<string, unknown>,
    })
    return row
  } catch (err: unknown) {
    if (pgErrorCode(err) === '23505') {
      conflict('A grading component with that code already exists.')
    }
    throw err
  }
}

export async function updateGradeComponent(actorUserId: string, id: string, input: {
  code?: string
  name?: string
  defaultWeight?: number
  sortOrder?: number
  isActive?: boolean
}) {
  const db = useDb()
  try {
    const _r = await db.update(schema.gradeComponents).set({
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.defaultWeight !== undefined ? { defaultWeight: input.defaultWeight.toFixed(2) } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      updatedAt: new Date(),
    }).where(eq(schema.gradeComponents.id, id)).returning()
    const row = _r[0]!
    if (!row) notFound('Grading component not found')
    await recordAudit({
      actorUserId,
      action: 'grade_component.update',
      resourceType: 'grade_component',
      resourceId: id,
      metadata: input as Record<string, unknown>,
    })
    return row
  } catch (err: unknown) {
    if (pgErrorCode(err) === '23505') {
      conflict('A grading component with that code already exists.')
    }
    throw err
  }
}

export async function deleteGradeComponent(actorUserId: string, id: string) {
  const db = useDb()
  const _r = await db.delete(schema.gradeComponents).where(eq(schema.gradeComponents.id, id)).returning()
  const row = _r[0]!
  if (!row) notFound('Grading component not found')
  await recordAudit({
    actorUserId,
    action: 'grade_component.delete',
    resourceType: 'grade_component',
    resourceId: id,
    metadata: { code: row.code } as Record<string, unknown>,
  })
  return row
}

async function getAssignmentOrThrow(assignmentId: string) {
  const db = useDb()
  const [row] = await db
    .select()
    .from(schema.teacherAssignments)
    .where(eq(schema.teacherAssignments.id, assignmentId))
  if (!row) notFound('Teacher assignment not found')
  return row
}

export async function listGradeSheets(filters: {
  teacherUserId?: string
  academicYearId?: string
  gradingPeriodId?: string
  status?: GradeSheetStatus | 'all' | 'open'
  search?: string
} = {}) {
  const db = useDb()
  const conditions = []
  if (filters.teacherUserId) conditions.push(eq(schema.teacherAssignments.teacherUserId, filters.teacherUserId))
  if (filters.academicYearId) conditions.push(eq(schema.teacherAssignments.academicYearId, filters.academicYearId))
  if (filters.gradingPeriodId) conditions.push(eq(schema.gradeSheets.gradingPeriodId, filters.gradingPeriodId))
  if (filters.status === 'open') {
    conditions.push(inArray(schema.gradeSheets.status, ['draft', 'submitted', 'reviewed']))
  } else if (filters.status && filters.status !== 'all') {
    conditions.push(eq(schema.gradeSheets.status, filters.status))
  }
  if (filters.search) {
    const term = `%${filters.search.toLowerCase()}%`
    conditions.push(sql`(LOWER(${schema.subjects.name}) LIKE ${term} OR LOWER(${schema.subjects.code}) LIKE ${term} OR LOWER(${schema.users.firstName}) LIKE ${term} OR LOWER(${schema.users.lastName}) LIKE ${term})`)
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined
  const base = db
    .select({
      id: schema.gradeSheets.id,
      status: schema.gradeSheets.status,
      releasedAt: schema.gradeSheets.releasedAt,
      note: schema.gradeSheets.note,
      teacherUserId: schema.teacherAssignments.teacherUserId,
      teacherName: sql<string>`${schema.users.firstName} || ' ' || ${schema.users.lastName}`,
      subjectCode: schema.subjects.code,
      subjectName: schema.subjects.name,
      sectionName: schema.sections.name,
      gradeLevelName: schema.gradeLevels.name,
      academicYearName: schema.academicYears.name,
      academicYearId: schema.teacherAssignments.academicYearId,
      gradingPeriodId: schema.gradeSheets.gradingPeriodId,
      gradingPeriodName: schema.gradingPeriods.name,
      entryCount: sql<number>`(SELECT count(*)::int FROM ${schema.gradeEntries} ge WHERE ge.grade_sheet_id = ${schema.gradeSheets.id})`,
      createdAt: schema.gradeSheets.createdAt,
      updatedAt: schema.gradeSheets.updatedAt,
    })
    .from(schema.gradeSheets)
    .leftJoin(schema.teacherAssignments, eq(schema.teacherAssignments.id, schema.gradeSheets.teacherAssignmentId))
    .leftJoin(schema.users, eq(schema.users.id, schema.teacherAssignments.teacherUserId))
    .leftJoin(schema.subjects, eq(schema.subjects.id, schema.teacherAssignments.subjectId))
    .leftJoin(schema.sections, eq(schema.sections.id, schema.teacherAssignments.sectionId))
    .leftJoin(schema.gradeLevels, eq(schema.gradeLevels.id, schema.sections.gradeLevelId))
    .leftJoin(schema.academicYears, eq(schema.academicYears.id, schema.teacherAssignments.academicYearId))
    .leftJoin(schema.gradingPeriods, eq(schema.gradingPeriods.id, schema.gradeSheets.gradingPeriodId))
    .orderBy(desc(schema.gradeSheets.updatedAt))
  return where ? await base.where(where) : await base
}

export async function getGradeSheet(id: string) {
  const db = useDb()
  const [sheet] = await db
    .select({
      id: schema.gradeSheets.id,
      teacherAssignmentId: schema.gradeSheets.teacherAssignmentId,
      gradingPeriodId: schema.gradeSheets.gradingPeriodId,
      status: schema.gradeSheets.status,
      releasedAt: schema.gradeSheets.releasedAt,
      note: schema.gradeSheets.note,
      createdAt: schema.gradeSheets.createdAt,
      updatedAt: schema.gradeSheets.updatedAt,
      teacherUserId: schema.teacherAssignments.teacherUserId,
      teacherName: sql<string>`${schema.users.firstName} || ' ' || ${schema.users.lastName}`,
      subjectId: schema.subjects.id,
      subjectCode: schema.subjects.code,
      subjectName: schema.subjects.name,
      sectionId: schema.sections.id,
      sectionName: schema.sections.name,
      gradeLevelName: schema.gradeLevels.name,
      academicYearId: schema.teacherAssignments.academicYearId,
      academicYearName: schema.academicYears.name,
      gradingPeriodName: schema.gradingPeriods.name,
    })
    .from(schema.gradeSheets)
    .leftJoin(schema.teacherAssignments, eq(schema.teacherAssignments.id, schema.gradeSheets.teacherAssignmentId))
    .leftJoin(schema.users, eq(schema.users.id, schema.teacherAssignments.teacherUserId))
    .leftJoin(schema.subjects, eq(schema.subjects.id, schema.teacherAssignments.subjectId))
    .leftJoin(schema.sections, eq(schema.sections.id, schema.teacherAssignments.sectionId))
    .leftJoin(schema.gradeLevels, eq(schema.gradeLevels.id, schema.sections.gradeLevelId))
    .leftJoin(schema.academicYears, eq(schema.academicYears.id, schema.teacherAssignments.academicYearId))
    .leftJoin(schema.gradingPeriods, eq(schema.gradingPeriods.id, schema.gradeSheets.gradingPeriodId))
    .where(eq(schema.gradeSheets.id, id))
  if (!sheet) return null

  const components = await listGradeComponents(true)

  const entries = await db
    .select({
      id: schema.gradeEntries.id,
      enrollmentId: schema.gradeEntries.enrollmentId,
      studentName: sql<string>`${schema.users.firstName} || ' ' || COALESCE(${schema.users.middleName} || ' ', '') || ${schema.users.lastName}`,
      studentNumber: schema.studentProfiles.studentNumber,
      componentScores: schema.gradeEntries.componentScores,
      finalScore: sql<number | null>`${schema.gradeEntries.finalScore}::float8`,
      remark: schema.gradeEntries.remark,
      remarks: schema.gradeEntries.remarks,
    })
    .from(schema.gradeEntries)
    .leftJoin(schema.enrollments, eq(schema.enrollments.id, schema.gradeEntries.enrollmentId))
    .leftJoin(schema.users, eq(schema.users.id, schema.enrollments.studentUserId))
    .leftJoin(schema.studentProfiles, eq(schema.studentProfiles.userId, schema.enrollments.studentUserId))
    .where(eq(schema.gradeEntries.gradeSheetId, id))
    .orderBy(asc(schema.users.lastName), asc(schema.users.firstName))

  return { ...sheet, components, entries }
}

export async function getOrCreateGradeSheet(actorUserId: string, actorRoles: string[], input: { assignmentId: string; gradingPeriodId: string }) {
  const db = useDb()
  const assignment = await getAssignmentOrThrow(input.assignmentId)
  if (assignment.teacherUserId !== actorUserId && !actorRoles.includes('admin') && !actorRoles.includes('registrar')) {
    forbidden('You can only create grade sheets for your own assignments.')
  }

  const [existing] = await db
    .select()
    .from(schema.gradeSheets)
    .where(and(
      eq(schema.gradeSheets.teacherAssignmentId, input.assignmentId),
      eq(schema.gradeSheets.gradingPeriodId, input.gradingPeriodId),
    ))
  if (existing) return await getGradeSheet(existing.id)

  const [period] = await db.select().from(schema.gradingPeriods).where(eq(schema.gradingPeriods.id, input.gradingPeriodId))
  if (!period) notFound('Grading period not found')
  if (period.academicYearId !== assignment.academicYearId) {
    unprocessable('The grading period does not belong to this assignment academic year.')
  }

  const created = await db.transaction(async (tx) => {
    const _r = await tx.insert(schema.gradeSheets).values({
      teacherAssignmentId: input.assignmentId,
      gradingPeriodId: input.gradingPeriodId,
      status: 'draft',
    }).returning()
    const sheet = _r[0]!

    const enrolled = await tx
      .select({ id: schema.enrollments.id })
      .from(schema.enrollments)
      .where(and(
        eq(schema.enrollments.sectionId, assignment.sectionId),
        eq(schema.enrollments.academicYearId, assignment.academicYearId),
        eq(schema.enrollments.status, 'enrolled'),
      ))
    if (enrolled.length > 0) {
      await tx.insert(schema.gradeEntries).values(
        enrolled.map((e) => ({
          gradeSheetId: sheet.id,
          enrollmentId: e.id,
          componentScores: {},
        })),
      )
    }
    return sheet
  })

  await recordAudit({
    actorUserId,
    action: 'grade_sheet.create',
    resourceType: 'grade_sheet',
    resourceId: created.id,
    metadata: { assignmentId: input.assignmentId, gradingPeriodId: input.gradingPeriodId } as Record<string, unknown>,
  })
  return await getGradeSheet(created.id)
}

export async function updateGradeEntries(
  actorUserId: string,
  actorRoles: string[],
  sheetId: string,
  entries: { enrollmentId: string; scores: Record<string, number>; remarks?: string | null }[],
) {
  const db = useDb()
  const sheet = await getGradeSheet(sheetId)
  if (!sheet) notFound('Grade sheet not found')
  if (sheet.status !== 'draft') {
    unprocessable('Entries can only be edited while the sheet is in draft.')
  }
  const assignment = await getAssignmentOrThrow(sheet.teacherAssignmentId)
  if (assignment.teacherUserId !== actorUserId && !actorRoles.includes('admin') && !actorRoles.includes('registrar')) {
    forbidden('Only the assigned teacher can enter grades.')
  }

  const components = await listGradeComponents(true)
  const weights: Record<string, number> = {}
  for (const c of components) weights[c.id] = c.defaultWeight

  const entryIds = new Set(entries.map((e) => e.enrollmentId))
  const existing = await db
    .select({ id: schema.gradeEntries.id, enrollmentId: schema.gradeEntries.enrollmentId })
    .from(schema.gradeEntries)
    .where(and(
      eq(schema.gradeEntries.gradeSheetId, sheetId),
      inArray(schema.gradeEntries.enrollmentId, [...entryIds]),
    ))
  const byEnrollment = new Map(existing.map((e) => [e.enrollmentId, e.id]))
  if (byEnrollment.size !== entries.length) {
    unprocessable('Some students are not part of this grade sheet.')
  }

  await db.transaction(async (tx) => {
    for (const entry of entries) {
      const entryId = byEnrollment.get(entry.enrollmentId)
      if (!entryId) continue
      const componentScores: Record<string, number> = {}
      let weighted = 0
      let hasAny = false
      for (const c of components) {
        const v = entry.scores[c.id]
        if (v !== undefined && v !== null) {
          componentScores[c.id] = v
          weighted += v * (weights[c.id] ?? 0)
          hasAny = true
        }
      }
      const finalScore = hasAny ? Math.round((weighted / 100) * 100) / 100 : null
      const remark = finalScore !== null ? (finalScore >= 75 ? 'Passed' : 'Failed') : null
      await tx
        .update(schema.gradeEntries)
        .set({
          componentScores,
          finalScore: finalScore !== null ? String(finalScore) : null,
          remark,
          remarks: entry.remarks ?? null,
          updatedAt: new Date(),
        })
        .where(eq(schema.gradeEntries.id, entryId))
    }
  })

  await recordAudit({
    actorUserId,
    action: 'grade_entries.update',
    resourceType: 'grade_sheet',
    resourceId: sheetId,
  })
  return await getGradeSheet(sheetId)
}

export async function transitionGradeSheet(
  actorUserId: string,
  actorRoles: string[],
  sheetId: string,
  input: { toStatus: GradeSheetStatus | 'draft'; note?: string | null },
) {
  const db = useDb()
  const [sheet] = await db.select().from(schema.gradeSheets).where(eq(schema.gradeSheets.id, sheetId))
  if (!sheet) notFound('Grade sheet not found')
  const assignment = await getAssignmentOrThrow(sheet.teacherAssignmentId)
  const isTeacher = assignment.teacherUserId === actorUserId
  const isStaff = actorRoles.includes('admin') || actorRoles.includes('registrar')

  const from = sheet.status as GradeSheetStatus
  const to = input.toStatus as GradeSheetStatus

  if (to === 'draft' && from === 'submitted' && isTeacher) {
    // teacher retracts submission
  } else if (to === 'submitted' && from === 'draft' && isTeacher) {
    // teacher submits
  } else if (to === 'reviewed' && (from === 'submitted') && isStaff) {
    // registrar reviews
  } else if (to === 'finalized' && (from === 'reviewed' || from === 'submitted') && isStaff) {
    // registrar finalizes
  } else if (to === 'locked' && from === 'finalized' && isStaff) {
    // lock
  } else {
    forbidden('This status transition is not permitted.')
  }

  const updates: Record<string, unknown> = {
    status: to,
    updatedAt: new Date(),
  }
  if (to === 'finalized' || to === 'locked') {
    updates.releasedAt = new Date()
  } else if (to === 'draft') {
    updates.releasedAt = null
  }
  if (input.note !== undefined) updates.note = input.note

  return await db.transaction(async (tx) => {
    const _r = await tx
      .update(schema.gradeSheets)
      .set(updates)
      .where(eq(schema.gradeSheets.id, sheetId))
      .returning()
    const updated = _r[0]!
    await recordAudit({
      actorUserId,
      action: `grade_sheet.${to}`,
      resourceType: 'grade_sheet',
      resourceId: sheetId,
      metadata: { from, to, note: input.note ?? null } as Record<string, unknown>,
    })
    return updated
  })
}

export interface StudentGradeView {
  gradingPeriodId: string
  gradingPeriodName: string
  gradingPeriodSortOrder: number
  subjectId: string
  subjectCode: string
  subjectName: string
  teacherName: string | null
  componentScores: Record<string, number>
  finalScore: number | null
  remark: string | null
  remarks: string | null
  releasedAt: string | null
}

export async function listReleasedGradesForStudent(studentUserId: string, academicYearId?: string) {
  const db = useDb()
  const conditions = [
    eq(schema.enrollments.studentUserId, studentUserId),
    sql`${schema.gradeSheets.releasedAt} IS NOT NULL`,
  ]
  if (academicYearId) conditions.push(eq(schema.enrollments.academicYearId, academicYearId))
  const where = and(...conditions)

  const rows = await db
    .select({
      gradingPeriodId: schema.gradingPeriods.id,
      gradingPeriodName: schema.gradingPeriods.name,
      gradingPeriodSortOrder: schema.gradingPeriods.sortOrder,
      subjectId: schema.subjects.id,
      subjectCode: schema.subjects.code,
      subjectName: schema.subjects.name,
      teacherName: sql<string | null>`${schema.users.firstName} || ' ' || ${schema.users.lastName}`,
      componentScores: schema.gradeEntries.componentScores,
      finalScore: sql<number | null>`${schema.gradeEntries.finalScore}::float8`,
      remark: schema.gradeEntries.remark,
      remarks: schema.gradeEntries.remarks,
      releasedAt: schema.gradeSheets.releasedAt,
    })
    .from(schema.gradeEntries)
    .innerJoin(schema.enrollments, eq(schema.enrollments.id, schema.gradeEntries.enrollmentId))
    .innerJoin(schema.gradeSheets, eq(schema.gradeSheets.id, schema.gradeEntries.gradeSheetId))
    .innerJoin(schema.gradingPeriods, eq(schema.gradingPeriods.id, schema.gradeSheets.gradingPeriodId))
    .innerJoin(schema.teacherAssignments, eq(schema.teacherAssignments.id, schema.gradeSheets.teacherAssignmentId))
    .innerJoin(schema.subjects, eq(schema.subjects.id, schema.teacherAssignments.subjectId))
    .leftJoin(schema.users, eq(schema.users.id, schema.teacherAssignments.teacherUserId))
    .where(where)
    .orderBy(asc(schema.gradingPeriods.sortOrder), asc(schema.subjects.code))

  return rows.map((r) => ({
    ...r,
    componentScores: (r.componentScores ?? {}) as Record<string, number>,
    releasedAt: r.releasedAt ? new Date(r.releasedAt).toISOString() : null,
  }))
}

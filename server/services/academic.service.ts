import { useDb } from '../db'
import * as schema from '../db/schema'
import { and, asc, desc, eq, sql } from 'drizzle-orm'
import { recordAudit } from './audit/audit.service'
import { conflict, notFound, unprocessable, pgErrorCode } from '../utils/http'
import type {
  AcademicYearCreate, AcademicYearUpdate,
  GradingPeriodCreate, GradingPeriodUpdate,
  GradeLevelCreate, GradeLevelUpdate,
  ProgramCreate, ProgramUpdate,
  SectionCreate, SectionUpdate,
  SubjectCreate, SubjectUpdate,
  TeacherAssignmentCreate, TeacherAssignmentUpdate,
} from '../schemas/academic.schema'

function dateOnly(s: string): string {
  return s
}

export async function listAcademicYears() {
  const db = useDb()
  return await db
    .select()
    .from(schema.academicYears)
    .orderBy(desc(schema.academicYears.startDate))
}

export async function getAcademicYear(id: string) {
  const db = useDb()
  const [row] = await db.select().from(schema.academicYears).where(eq(schema.academicYears.id, id))
  return row ?? null
}

export async function getCurrentAcademicYear() {
  const db = useDb()
  const [row] = await db.select().from(schema.academicYears).where(eq(schema.academicYears.isCurrent, true))
  return row ?? null
}

export async function createAcademicYear(actorUserId: string, input: AcademicYearCreate) {
  const db = useDb()
  return await db.transaction(async (tx) => {
    if (input.setCurrent) {
      await tx.update(schema.academicYears).set({ isCurrent: false })
    }
    try {
      const _r = await tx.insert(schema.academicYears).values({
        name: input.name,
        startDate: dateOnly(input.startDate),
        endDate: dateOnly(input.endDate),
        isCurrent: input.setCurrent,
      }).returning()
      const row = _r[0]!
      await recordAudit({ actorUserId, action: 'academic_year.create', resourceType: 'academic_year', resourceId: row.id, metadata: { name: row.name } })
      return row
    } catch (err: unknown) {
      if (pgErrorCode(err) === '23505') conflict('An academic year with that name already exists.')
      throw err
    }
  })
}

export async function updateAcademicYear(actorUserId: string, id: string, input: AcademicYearUpdate) {
  const db = useDb()
  return await db.transaction(async (tx) => {
    if (input.isCurrent === true) {
      await tx.update(schema.academicYears).set({ isCurrent: false })
    }
    try {
      const _r = await tx.update(schema.academicYears).set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.startDate !== undefined ? { startDate: dateOnly(input.startDate) } : {}),
        ...(input.endDate !== undefined ? { endDate: dateOnly(input.endDate) } : {}),
        ...(input.isCurrent !== undefined ? { isCurrent: input.isCurrent } : {}),
        updatedAt: new Date(),
      }).where(eq(schema.academicYears.id, id)).returning()
      const row = _r[0]!
      if (!row) notFound('Academic year not found')
      await recordAudit({ actorUserId, action: 'academic_year.update', resourceType: 'academic_year', resourceId: id, metadata: input as Record<string, unknown> })
      return row
    } catch (err: unknown) {
      if (pgErrorCode(err) === '23505') conflict('An academic year with that name already exists.')
      throw err
    }
  })
}

export async function deleteAcademicYear(actorUserId: string, id: string) {
  const db = useDb()
  const [used] = await db.select({ id: schema.registrationApplications.id }).from(schema.registrationApplications).where(eq(schema.registrationApplications.academicYearId, id)).limit(1)
  if (used) unprocessable('Cannot delete: this academic year is referenced by registrations. Mark it inactive instead.')
  const _r = await db.delete(schema.academicYears).where(eq(schema.academicYears.id, id)).returning()
      const row = _r[0]!
  if (!row) notFound('Academic year not found')
  await recordAudit({ actorUserId, action: 'academic_year.delete', resourceType: 'academic_year', resourceId: id, metadata: { name: row.name } })
  return row
}

export async function listGradingPeriods(academicYearId?: string) {
  const db = useDb()
  const base = db.select().from(schema.gradingPeriods)
  const rows = academicYearId
    ? await base.where(eq(schema.gradingPeriods.academicYearId, academicYearId)).orderBy(asc(schema.gradingPeriods.sortOrder))
    : await base.orderBy(asc(schema.gradingPeriods.academicYearId), asc(schema.gradingPeriods.sortOrder))
  return rows
}

export async function createGradingPeriod(actorUserId: string, input: GradingPeriodCreate) {
  const db = useDb()
  return await db.transaction(async (tx) => {
    if (input.setCurrent) {
      await tx.update(schema.gradingPeriods).set({ isCurrent: false }).where(eq(schema.gradingPeriods.academicYearId, input.academicYearId))
    }
    try {
      const _r = await tx.insert(schema.gradingPeriods).values({
        academicYearId: input.academicYearId,
        name: input.name,
        sortOrder: input.sortOrder,
        startDate: dateOnly(input.startDate),
        endDate: dateOnly(input.endDate),
        isCurrent: input.setCurrent,
      }).returning()
      const row = _r[0]!
      await recordAudit({ actorUserId, action: 'grading_period.create', resourceType: 'grading_period', resourceId: row.id, metadata: { name: row.name, academicYearId: row.academicYearId } })
      return row
    } catch (err: unknown) {
      if (pgErrorCode(err) === '23505') conflict('A grading period with that name already exists in this academic year.')
      throw err
    }
  })
}

export async function updateGradingPeriod(actorUserId: string, id: string, input: GradingPeriodUpdate) {
  const db = useDb()
  return await db.transaction(async (tx) => {
    const [existing] = await tx.select().from(schema.gradingPeriods).where(eq(schema.gradingPeriods.id, id))
    if (!existing) notFound('Grading period not found')
    if (input.isCurrent === true) {
      await tx.update(schema.gradingPeriods).set({ isCurrent: false }).where(eq(schema.gradingPeriods.academicYearId, existing.academicYearId))
    }
    try {
      const _r = await tx.update(schema.gradingPeriods).set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        ...(input.startDate !== undefined ? { startDate: dateOnly(input.startDate) } : {}),
        ...(input.endDate !== undefined ? { endDate: dateOnly(input.endDate) } : {}),
        ...(input.isCurrent !== undefined ? { isCurrent: input.isCurrent } : {}),
        updatedAt: new Date(),
      }).where(eq(schema.gradingPeriods.id, id)).returning()
      const row = _r[0]!
      await recordAudit({ actorUserId, action: 'grading_period.update', resourceType: 'grading_period', resourceId: id, metadata: input as Record<string, unknown> })
      return row
    } catch (err: unknown) {
      if (pgErrorCode(err) === '23505') conflict('A grading period with that name already exists in this academic year.')
      throw err
    }
  })
}

export async function deleteGradingPeriod(actorUserId: string, id: string) {
  const db = useDb()
  const _r = await db.delete(schema.gradingPeriods).where(eq(schema.gradingPeriods.id, id)).returning()
      const row = _r[0]!
  if (!row) notFound('Grading period not found')
  await recordAudit({ actorUserId, action: 'grading_period.delete', resourceType: 'grading_period', resourceId: id, metadata: { name: row.name } })
  return row
}

export async function listGradeLevels() {
  const db = useDb()
  return await db.select().from(schema.gradeLevels).orderBy(asc(schema.gradeLevels.sortOrder))
}

export async function createGradeLevel(actorUserId: string, input: GradeLevelCreate) {
  const db = useDb()
  try {
    const _r = await db.insert(schema.gradeLevels).values({ name: input.name, sortOrder: input.sortOrder }).returning()
      const row = _r[0]!
    await recordAudit({ actorUserId, action: 'grade_level.create', resourceType: 'grade_level', resourceId: row.id, metadata: { name: row.name } })
    return row
  } catch (err: unknown) {
    if (pgErrorCode(err) === '23505') conflict('A grade level with that name already exists.')
    throw err
  }
}

export async function updateGradeLevel(actorUserId: string, id: string, input: GradeLevelUpdate) {
  const db = useDb()
  try {
    const _r = await db.update(schema.gradeLevels).set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      updatedAt: new Date(),
    }).where(eq(schema.gradeLevels.id, id)).returning()
      const row = _r[0]!
    if (!row) notFound('Grade level not found')
    await recordAudit({ actorUserId, action: 'grade_level.update', resourceType: 'grade_level', resourceId: id, metadata: input as Record<string, unknown> })
    return row
  } catch (err: unknown) {
    if (pgErrorCode(err) === '23505') conflict('A grade level with that name already exists.')
    throw err
  }
}

export async function deleteGradeLevel(actorUserId: string, id: string) {
  const db = useDb()
  const [used] = await db.select({ id: schema.sections.id }).from(schema.sections).where(eq(schema.sections.gradeLevelId, id)).limit(1)
  if (used) unprocessable('Cannot delete: sections exist for this grade level. Remove or reassign them first.')
  const _r = await db.delete(schema.gradeLevels).where(eq(schema.gradeLevels.id, id)).returning()
      const row = _r[0]!
  if (!row) notFound('Grade level not found')
  await recordAudit({ actorUserId, action: 'grade_level.delete', resourceType: 'grade_level', resourceId: id, metadata: { name: row.name } })
  return row
}

export async function listPrograms() {
  const db = useDb()
  return await db.select().from(schema.programs).orderBy(asc(schema.programs.name))
}

export async function createProgram(actorUserId: string, input: ProgramCreate) {
  const db = useDb()
  try {
    const _r = await db.insert(schema.programs).values({
      code: input.code,
      name: input.name,
      description: input.description ?? null,
    }).returning()
      const row = _r[0]!
    await recordAudit({ actorUserId, action: 'program.create', resourceType: 'program', resourceId: row.id, metadata: { code: row.code } })
    return row
  } catch (err: unknown) {
    if (pgErrorCode(err) === '23505') conflict('A program with that code already exists.')
    throw err
  }
}

export async function updateProgram(actorUserId: string, id: string, input: ProgramUpdate) {
  const db = useDb()
  try {
    const _r = await db.update(schema.programs).set({
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      updatedAt: new Date(),
    }).where(eq(schema.programs.id, id)).returning()
      const row = _r[0]!
    if (!row) notFound('Program not found')
    await recordAudit({ actorUserId, action: 'program.update', resourceType: 'program', resourceId: id, metadata: input as Record<string, unknown> })
    return row
  } catch (err: unknown) {
    if (pgErrorCode(err) === '23505') conflict('A program with that code already exists.')
    throw err
  }
}

export async function deleteProgram(actorUserId: string, id: string) {
  const db = useDb()
  const _r = await db.delete(schema.programs).where(eq(schema.programs.id, id)).returning()
      const row = _r[0]!
  if (!row) notFound('Program not found')
  await recordAudit({ actorUserId, action: 'program.delete', resourceType: 'program', resourceId: id, metadata: { code: row.code } })
  return row
}

export async function listSections(filters: { academicYearId?: string; gradeLevelId?: string } = {}) {
  const db = useDb()
  const conditions = []
  if (filters.academicYearId) conditions.push(eq(schema.sections.academicYearId, filters.academicYearId))
  if (filters.gradeLevelId) conditions.push(eq(schema.sections.gradeLevelId, filters.gradeLevelId))
  const where = conditions.length > 0 ? and(...conditions) : undefined
  const base = db
    .select({
      id: schema.sections.id,
      academicYearId: schema.sections.academicYearId,
      gradeLevelId: schema.sections.gradeLevelId,
      name: schema.sections.name,
      capacity: schema.sections.capacity,
      adviserUserId: schema.sections.adviserUserId,
      academicYearName: schema.academicYears.name,
      gradeLevelName: schema.gradeLevels.name,
      adviserName: sql<string>`${schema.users.firstName} || ' ' || ${schema.users.lastName}`,
      createdAt: schema.sections.createdAt,
      updatedAt: schema.sections.updatedAt,
    })
    .from(schema.sections)
    .leftJoin(schema.academicYears, eq(schema.academicYears.id, schema.sections.academicYearId))
    .leftJoin(schema.gradeLevels, eq(schema.gradeLevels.id, schema.sections.gradeLevelId))
    .leftJoin(schema.users, eq(schema.users.id, schema.sections.adviserUserId))
    .orderBy(asc(schema.academicYears.startDate), asc(schema.gradeLevels.sortOrder), asc(schema.sections.name))
  return where ? await base.where(where) : await base
}

export async function createSection(actorUserId: string, input: SectionCreate) {
  const db = useDb()
  try {
    const _r = await db.insert(schema.sections).values({
      academicYearId: input.academicYearId,
      gradeLevelId: input.gradeLevelId,
      name: input.name,
      capacity: input.capacity,
      adviserUserId: input.adviserUserId ?? null,
    }).returning()
      const row = _r[0]!
    await recordAudit({ actorUserId, action: 'section.create', resourceType: 'section', resourceId: row.id, metadata: { name: row.name } })
    return row
  } catch (err: unknown) {
    if (pgErrorCode(err) === '23505') conflict('A section with that name already exists for that grade level and academic year.')
    throw err
  }
}

export async function updateSection(actorUserId: string, id: string, input: SectionUpdate) {
  const db = useDb()
  try {
    const _r = await db.update(schema.sections).set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.adviserUserId !== undefined ? { adviserUserId: input.adviserUserId } : {}),
      updatedAt: new Date(),
    }).where(eq(schema.sections.id, id)).returning()
      const row = _r[0]!
    if (!row) notFound('Section not found')
    await recordAudit({ actorUserId, action: 'section.update', resourceType: 'section', resourceId: id, metadata: input as Record<string, unknown> })
    return row
  } catch (err: unknown) {
    if (pgErrorCode(err) === '23505') conflict('A section with that name already exists for that grade level and academic year.')
    throw err
  }
}

export async function deleteSection(actorUserId: string, id: string) {
  const db = useDb()
  const [used] = await db.select({ id: schema.teacherAssignments.id }).from(schema.teacherAssignments).where(eq(schema.teacherAssignments.sectionId, id)).limit(1)
  if (used) unprocessable('Cannot delete: teacher assignments exist for this section. Remove or reassign them first.')
  const _r = await db.delete(schema.sections).where(eq(schema.sections.id, id)).returning()
      const row = _r[0]!
  if (!row) notFound('Section not found')
  await recordAudit({ actorUserId, action: 'section.delete', resourceType: 'section', resourceId: id, metadata: { name: row.name } })
  return row
}

export async function listSubjects(filters: { gradeLevelId?: string; isActive?: boolean } = {}) {
  const db = useDb()
  const conditions = []
  if (filters.gradeLevelId) conditions.push(eq(schema.subjects.gradeLevelId, filters.gradeLevelId))
  if (typeof filters.isActive === 'boolean') conditions.push(eq(schema.subjects.isActive, filters.isActive))
  const where = conditions.length > 0 ? and(...conditions) : undefined
  const base = db
    .select({
      id: schema.subjects.id,
      code: schema.subjects.code,
      name: schema.subjects.name,
      description: schema.subjects.description,
      gradeLevelId: schema.subjects.gradeLevelId,
      gradeLevelName: schema.gradeLevels.name,
      isActive: schema.subjects.isActive,
      createdAt: schema.subjects.createdAt,
      updatedAt: schema.subjects.updatedAt,
    })
    .from(schema.subjects)
    .leftJoin(schema.gradeLevels, eq(schema.gradeLevels.id, schema.subjects.gradeLevelId))
    .orderBy(asc(schema.subjects.code))
  return where ? await base.where(where) : await base
}

export async function createSubject(actorUserId: string, input: SubjectCreate) {
  const db = useDb()
  try {
    const _r = await db.insert(schema.subjects).values({
      code: input.code,
      name: input.name,
      description: input.description ?? null,
      gradeLevelId: input.gradeLevelId ?? null,
      isActive: input.isActive ?? true,
    }).returning()
      const row = _r[0]!
    await recordAudit({ actorUserId, action: 'subject.create', resourceType: 'subject', resourceId: row.id, metadata: { code: row.code } })
    return row
  } catch (err: unknown) {
    if (pgErrorCode(err) === '23505') conflict('A subject with that code already exists.')
    throw err
  }
}

export async function updateSubject(actorUserId: string, id: string, input: SubjectUpdate) {
  const db = useDb()
  try {
    const _r = await db.update(schema.subjects).set({
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.gradeLevelId !== undefined ? { gradeLevelId: input.gradeLevelId } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      updatedAt: new Date(),
    }).where(eq(schema.subjects.id, id)).returning()
      const row = _r[0]!
    if (!row) notFound('Subject not found')
    await recordAudit({ actorUserId, action: 'subject.update', resourceType: 'subject', resourceId: id, metadata: input as Record<string, unknown> })
    return row
  } catch (err: unknown) {
    if (pgErrorCode(err) === '23505') conflict('A subject with that code already exists.')
    throw err
  }
}

export async function deleteSubject(actorUserId: string, id: string) {
  const db = useDb()
  const [used] = await db.select({ id: schema.teacherAssignments.id }).from(schema.teacherAssignments).where(eq(schema.teacherAssignments.subjectId, id)).limit(1)
  if (used) unprocessable('Cannot delete: teacher assignments use this subject. Remove or reassign them first.')
  const _r = await db.delete(schema.subjects).where(eq(schema.subjects.id, id)).returning()
      const row = _r[0]!
  if (!row) notFound('Subject not found')
  await recordAudit({ actorUserId, action: 'subject.delete', resourceType: 'subject', resourceId: id, metadata: { code: row.code } })
  return row
}

export async function listTeacherAssignments(filters: { academicYearId?: string; teacherUserId?: string; sectionId?: string } = {}) {
  const db = useDb()
  const conditions = []
  if (filters.academicYearId) conditions.push(eq(schema.teacherAssignments.academicYearId, filters.academicYearId))
  if (filters.teacherUserId) conditions.push(eq(schema.teacherAssignments.teacherUserId, filters.teacherUserId))
  if (filters.sectionId) conditions.push(eq(schema.teacherAssignments.sectionId, filters.sectionId))
  const where = conditions.length > 0 ? and(...conditions) : undefined
  const base = db
    .select({
      id: schema.teacherAssignments.id,
      teacherUserId: schema.teacherAssignments.teacherUserId,
      subjectId: schema.teacherAssignments.subjectId,
      sectionId: schema.teacherAssignments.sectionId,
      academicYearId: schema.teacherAssignments.academicYearId,
      isActive: schema.teacherAssignments.isActive,
      teacherName: sql<string>`t.first_name || ' ' || t.last_name`,
      subjectCode: schema.subjects.code,
      subjectName: schema.subjects.name,
      sectionName: schema.sections.name,
      academicYearName: schema.academicYears.name,
      gradeLevelName: schema.gradeLevels.name,
    })
    .from(schema.teacherAssignments)
    .leftJoin(sql`${schema.users} AS t`, sql`${schema.teacherAssignments.teacherUserId} = t.id`)
    .leftJoin(schema.subjects, eq(schema.subjects.id, schema.teacherAssignments.subjectId))
    .leftJoin(schema.sections, eq(schema.sections.id, schema.teacherAssignments.sectionId))
    .leftJoin(schema.academicYears, eq(schema.academicYears.id, schema.teacherAssignments.academicYearId))
    .leftJoin(schema.gradeLevels, eq(schema.gradeLevels.id, schema.sections.gradeLevelId))
    .orderBy(asc(schema.academicYears.startDate), asc(schema.gradeLevels.sortOrder), asc(schema.sections.name), asc(schema.subjects.code))
  return where ? await base.where(where) : await base
}

export async function createTeacherAssignment(actorUserId: string, input: TeacherAssignmentCreate) {
  const db = useDb()
  const [teacher] = await db.select({ id: schema.users.id }).from(schema.users)
    .leftJoin(schema.userRoles, eq(schema.userRoles.userId, schema.users.id))
    .leftJoin(schema.roles, eq(schema.roles.id, schema.userRoles.roleId))
    .where(and(eq(schema.users.id, input.teacherUserId), eq(schema.roles.key, 'teacher')))
    .limit(1)
  if (!teacher) unprocessable('The selected user does not have the teacher role.')
  try {
    const _r = await db.insert(schema.teacherAssignments).values({
      teacherUserId: input.teacherUserId,
      subjectId: input.subjectId,
      sectionId: input.sectionId,
      academicYearId: input.academicYearId,
      isActive: input.isActive ?? true,
    }).returning()
      const row = _r[0]!
    await recordAudit({ actorUserId, action: 'teacher_assignment.create', resourceType: 'teacher_assignment', resourceId: row.id, metadata: { teacherUserId: input.teacherUserId, subjectId: input.subjectId, sectionId: input.sectionId } })
    return row
  } catch (err: unknown) {
    if (pgErrorCode(err) === '23505') conflict('This teacher is already assigned to that subject and section for the academic year.')
    throw err
  }
}

export async function updateTeacherAssignment(actorUserId: string, id: string, input: TeacherAssignmentUpdate) {
  const db = useDb()
  const _r = await db.update(schema.teacherAssignments).set({
    ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    updatedAt: new Date(),
  }).where(eq(schema.teacherAssignments.id, id)).returning()
      const row = _r[0]!
  if (!row) notFound('Teacher assignment not found')
  await recordAudit({ actorUserId, action: 'teacher_assignment.update', resourceType: 'teacher_assignment', resourceId: id, metadata: input as Record<string, unknown> })
  return row
}

export async function deleteTeacherAssignment(actorUserId: string, id: string) {
  const db = useDb()
  const _r = await db.delete(schema.teacherAssignments).where(eq(schema.teacherAssignments.id, id)).returning()
      const row = _r[0]!
  if (!row) notFound('Teacher assignment not found')
  await recordAudit({ actorUserId, action: 'teacher_assignment.delete', resourceType: 'teacher_assignment', resourceId: id })
  return row
}

export async function listTeachers() {
  const db = useDb()
  return await db
    .select({ id: schema.users.id, firstName: schema.users.firstName, lastName: schema.users.lastName, email: schema.users.email })
    .from(schema.users)
    .leftJoin(schema.userRoles, eq(schema.userRoles.userId, schema.users.id))
    .leftJoin(schema.roles, eq(schema.roles.id, schema.userRoles.roleId))
    .where(eq(schema.roles.key, 'teacher'))
    .orderBy(asc(schema.users.lastName), asc(schema.users.firstName))
}
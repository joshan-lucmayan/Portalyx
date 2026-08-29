import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { eq, and } from 'drizzle-orm'
import * as schema from '../../server/db/schema'

const TEST_URL = process.env.DATABASE_URL || 'postgres://portalyx_test:portalyx_test@localhost:5432/portalyx_test'
let client: ReturnType<typeof postgres>
let db: ReturnType<typeof drizzle<typeof schema>>

beforeAll(async () => {
  client = postgres(TEST_URL, { max: 4 })
  db = drizzle(client, { schema })
  await client`DROP SCHEMA IF EXISTS drizzle CASCADE`
  await client`DROP SCHEMA IF EXISTS public CASCADE`
  await client`CREATE SCHEMA public`
  await client`GRANT ALL ON SCHEMA public TO portalyx_test`
  await migrate(db, { migrationsFolder: 'server/db/migrations' })
  await db.insert(schema.roles).values([
    { key: 'student', name: 'Student', sortOrder: 1 },
    { key: 'teacher', name: 'Teacher', sortOrder: 2 },
    { key: 'registrar', name: 'Registrar', sortOrder: 3 },
    { key: 'admin', name: 'Administrator', sortOrder: 4 },
  ]).onConflictDoNothing()
})

afterAll(async () => await client.end())

beforeEach(async () => {
  await db.delete(schema.gradeEntries)
  await db.delete(schema.gradeSheets)
  await db.delete(schema.enrollmentEvents)
  await db.delete(schema.enrollments)
  await db.delete(schema.teacherAssignments)
  await db.delete(schema.sections)
  await db.delete(schema.subjects)
  await db.delete(schema.gradingPeriods)
  await db.delete(schema.academicYears)
  await db.delete(schema.auditLogs)
  await db.delete(schema.authTokens)
  await db.delete(schema.sessions)
  await db.delete(schema.studentProfiles)
  await db.delete(schema.userRoles)
  await db.delete(schema.users)
})

describe('grading service (integration)', () => {
  it('creates a sheet, enters weighted grades, submits, finalizes, and releases to the student', async () => {
    process.env.DATABASE_URL = TEST_URL

    const acad = await import('../../server/services/academic.service')
    const enroll = await import('../../server/services/enrollment.service')
    const grading = await import('../../server/services/grading.service')

    // Users
    const [admin] = await db.insert(schema.users).values({
      email: 'adm@test.dev', passwordHash: 'h', firstName: 'Admin', lastName: 'User', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    const [adminRole] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, 'admin'))
    await db.insert(schema.userRoles).values({ userId: admin.id, roleId: adminRole.id })

    const [teacher] = await db.insert(schema.users).values({
      email: 'teach@test.dev', passwordHash: 'h', firstName: 'Tina', lastName: 'Teacher', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    const [teacherRole] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, 'teacher'))
    await db.insert(schema.userRoles).values({ userId: teacher.id, roleId: teacherRole.id })

    const [student] = await db.insert(schema.users).values({
      email: 'stu5@test.dev', passwordHash: 'h', firstName: 'Sue', lastName: 'Student', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    const [studentRole] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, 'student'))
    await db.insert(schema.userRoles).values({ userId: student.id, roleId: studentRole.id })

    // Academic structure
    const year = await acad.createAcademicYear(admin.id, { name: '2099-2099', startDate: '2099-06-01', endDate: '2099-03-31', setCurrent: true })
    const period = await acad.createGradingPeriod(admin.id, {
      academicYearId: year.id, name: 'Quarter 1', sortOrder: 1, startDate: '2099-06-01', endDate: '2099-08-15', setCurrent: true,
    })
    const gradeLevel = await acad.createGradeLevel(admin.id, { name: 'Grade 7', sortOrder: 7 })
    const subject = await acad.createSubject(admin.id, { code: 'MATH7', name: 'Mathematics 7', gradeLevelId: gradeLevel.id, isActive: true })
    const section = await acad.createSection(admin.id, { academicYearId: year.id, gradeLevelId: gradeLevel.id, name: 'Rizal', capacity: 30 })
    const assignment = await acad.createTeacherAssignment(admin.id, {
      teacherUserId: teacher.id, subjectId: subject.id, sectionId: section.id, academicYearId: year.id,
    })

    // Seed grading components (WW/PT/QA)
    await db.insert(schema.gradeComponents).values([
      { code: 'WW', name: 'Written Works', defaultWeight: '40.00', sortOrder: 1 },
      { code: 'PT', name: 'Performance Tasks', defaultWeight: '40.00', sortOrder: 2 },
      { code: 'QA', name: 'Quarterly Assessment', defaultWeight: '20.00', sortOrder: 3 },
    ]).onConflictDoNothing()

    // Enroll the student so the sheet has entries
    const enrollment = await enroll.createEnrollment(admin.id, ['admin'], {
      studentUserId: student.id, academicYearId: year.id, gradeLevelId: gradeLevel.id, sectionId: section.id,
    })
    await enroll.transitionEnrollment(admin.id, ['admin'], enrollment.id, { toStatus: 'enrolled' })

    // Ownership guard: another teacher cannot create the sheet
    const [otherTeacher] = await db.insert(schema.users).values({
      email: 'other@test.dev', passwordHash: 'h', firstName: 'Oth', lastName: 'Er', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    await db.insert(schema.userRoles).values({ userId: otherTeacher.id, roleId: teacherRole.id })
    const denied = grading.getOrCreateGradeSheet(otherTeacher.id, ['teacher'], {
      assignmentId: assignment.id, gradingPeriodId: period.id,
    }).catch((e: { statusCode?: number }) => e)
    expect((await denied).statusCode).toBe(403)

    // Teacher creates the sheet
    const sheet = await grading.getOrCreateGradeSheet(teacher.id, ['teacher'], {
      assignmentId: assignment.id, gradingPeriodId: period.id,
    })
    expect(sheet!.status).toBe('draft')
    expect(sheet!.entries.length).toBe(1)
    expect(sheet!.entries[0]!.studentNumber ?? null).toBeNull()

    // getOrCreate is idempotent
    const again = await grading.getOrCreateGradeSheet(teacher.id, ['teacher'], {
      assignmentId: assignment.id, gradingPeriodId: period.id,
    })
    expect(again!.id).toBe(sheet!.id)

    const components = await grading.listGradeComponents(true)
    expect(components.length).toBe(3)
    const ww = components.find((c) => c.code === 'WW')!
    const pt = components.find((c) => c.code === 'PT')!
    const qa = components.find((c) => c.code === 'QA')!

    // Enter scores: 90*0.4 + 80*0.4 + 70*0.2 = 82
    const updated = await grading.updateGradeEntries(teacher.id, ['teacher'], sheet!.id, [
      { enrollmentId: sheet!.entries[0]!.enrollmentId, scores: { [ww.id]: 90, [pt.id]: 80, [qa.id]: 70 } },
    ])
    const entry = updated!.entries[0]!
    expect(entry.finalScore).toBe(82)
    expect(entry.remark).toBe('Passed')

    // Students cannot transition
    const studentDenied = grading.transitionGradeSheet(student.id, ['student'], sheet!.id, { toStatus: 'submitted' })
      .catch((e: { statusCode?: number }) => e)
    expect((await studentDenied).statusCode).toBe(403)

    // Teacher submits, admin finalizes (release)
    await grading.transitionGradeSheet(teacher.id, ['teacher'], sheet!.id, { toStatus: 'submitted' })
    await grading.transitionGradeSheet(admin.id, ['admin'], sheet!.id, { toStatus: 'finalized' })
    const finalized = await grading.getGradeSheet(sheet!.id)
    expect(finalized!.status).toBe('finalized')
    expect(finalized!.releasedAt).not.toBeNull()

    // Student sees released grades
    const released = await grading.listReleasedGradesForStudent(student.id, year.id)
    expect(released.length).toBe(1)
    expect(released[0]!.finalScore).toBe(82)
    expect(released[0]!.subjectCode).toBe('MATH7')

    // Draft sheets are not released
    const draftEntries = await db.select().from(schema.gradeSheets).where(and(eq(schema.gradeSheets.status, 'draft')))
    expect(draftEntries.length).toBe(0)

    // Locked is terminal
    await grading.transitionGradeSheet(admin.id, ['admin'], sheet!.id, { toStatus: 'locked' })
    const lockDenied = grading.transitionGradeSheet(admin.id, ['admin'], sheet!.id, { toStatus: 'draft' })
      .catch((e: { statusCode?: number }) => e)
    expect((await lockDenied).statusCode).toBe(403)

    const [audit] = await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.action, 'grade_sheet.finalized'))
    expect(audit).toBeDefined()
  }, 30_000)
})

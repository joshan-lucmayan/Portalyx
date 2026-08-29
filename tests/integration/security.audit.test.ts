import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { eq } from 'drizzle-orm'
import * as schema from '../../server/db/schema'

const TEST_URL = process.env.DATABASE_URL || 'postgres://portalyx_test:portalyx_test@localhost:5432/portalyx_test'
let client: ReturnType<typeof postgres>
let db: ReturnType<typeof drizzle<typeof schema>>

async function createUser(email: string, firstName: string, lastName: string, roleKey: string) {
  const [role] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, roleKey))
  const [user] = await db.insert(schema.users).values({
    email, passwordHash: 'h', firstName, middleName: null, lastName, status: 'active', emailVerifiedAt: new Date(),
  }).returning({ id: schema.users.id })
  await db.insert(schema.userRoles).values({ userId: user.id, roleId: role.id })
  return user.id
}

async function seedStructure() {
  const adminId = await createUser('adm@test.dev', 'Admin', 'User', 'admin')
  const registrarId = await createUser('reg@test.dev', 'Reg', 'Staff', 'registrar')
  const teacherId = await createUser('tea@test.dev', 'Tina', 'Teacher', 'teacher')
  const teacher2Id = await createUser('tea2@test.dev', 'Terry', 'Teacher', 'teacher')
  const studentId = await createUser('stu@test.dev', 'Sara', 'Student', 'student')
  const student2Id = await createUser('stu2@test.dev', 'Bobby', 'Student', 'student')

  const acad = await import('../../server/services/academic.service')
  const year = await acad.createAcademicYear(adminId, { name: '2099-2099', startDate: '2099-06-01', endDate: '2099-03-31', setCurrent: true })
  const period = await acad.createGradingPeriod(adminId, {
    academicYearId: year.id, name: 'Quarter 1', sortOrder: 1, startDate: '2099-06-01', endDate: '2099-08-15', setCurrent: true,
  })
  const gradeLevel = await acad.createGradeLevel(adminId, { name: 'Grade 7', sortOrder: 7 })
  const subject = await acad.createSubject(adminId, { code: 'MATH7', name: 'Mathematics 7', gradeLevelId: gradeLevel.id, isActive: true })
  const section = await acad.createSection(adminId, { academicYearId: year.id, gradeLevelId: gradeLevel.id, name: 'Rizal', capacity: 30 })
  const assignment = await acad.createTeacherAssignment(adminId, {
    teacherUserId: teacherId, subjectId: subject.id, sectionId: section.id, academicYearId: year.id,
  })

  await db.insert(schema.gradeComponents).values([
    { code: 'WW', name: 'Written Works', defaultWeight: '40.00', sortOrder: 1 },
    { code: 'PT', name: 'Performance Tasks', defaultWeight: '40.00', sortOrder: 2 },
    { code: 'QA', name: 'Quarterly Assessment', defaultWeight: '20.00', sortOrder: 3 },
  ]).onConflictDoNothing()

  const enroll = await import('../../server/services/enrollment.service')
  const enrollment = await enroll.createEnrollment(adminId, ['admin'], {
    studentUserId: studentId, academicYearId: year.id, gradeLevelId: gradeLevel.id, sectionId: section.id,
  })
  const enrollment2 = await enroll.createEnrollment(adminId, ['admin'], {
    studentUserId: student2Id, academicYearId: year.id, gradeLevelId: gradeLevel.id, sectionId: section.id,
  })

  return { adminId, registrarId, teacherId, teacher2Id, studentId, student2Id, year, period, gradeLevel, subject, section, assignment, enrollment, enrollment2 }
}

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
  await db.delete(schema.gradeLevels)
  await db.delete(schema.registrationStatusHistory)
  await db.delete(schema.registrationApplications)
  await db.delete(schema.auditLogs)
  await db.delete(schema.authTokens)
  await db.delete(schema.sessions)
  await db.delete(schema.studentProfiles)
  await db.delete(schema.userRoles)
  await db.delete(schema.users)
})

describe('security audit (integration)', () => {
  it('password change revokes other sessions but keeps the current one', async () => {
    process.env.DATABASE_URL = TEST_URL
    process.env.EMAIL_VERIFICATION_REQUIRED = 'false'

    const account = await import('../../server/services/auth/account.service')
    const sessions = await import('../../server/services/auth/session.service')

    const { registerStudentAccount } = account
    const [grade] = await db.select().from(schema.gradeLevels).limit(1)
    const reg = await registerStudentAccount({
      email: 'sess@test.dev', password: 'StrongPass-123', firstName: 'S', middleName: null, lastName: 'User',
      dateOfBirth: null, contactNumber: null, address: null, intendedGradeLevelId: grade?.id ?? null,
    }, { actorUserId: null })

    const tokenA = await sessions.createSession(reg.id, { ip: '1.1.1.1' })
    const tokenB = await sessions.createSession(reg.id, { ip: '2.2.2.2' })
    const sessionB = await sessions.resolveSession(tokenB)
    expect(sessionB).not.toBeNull()

    // Change password while logged in: should revoke session A but keep session B
    await account.changePassword(reg.id, 'StrongPass-123', 'EvenStronger-456', sessionB!.id)
    expect(await sessions.resolveSession(tokenA)).toBeNull()
    expect(await sessions.resolveSession(tokenB)).not.toBeNull()
  }, 30_000)

  it('enforces section capacity when enrolling students', async () => {
    process.env.DATABASE_URL = TEST_URL
    const structure = await seedStructure()
    const enroll = await import('../../server/services/enrollment.service')

    // Set a tiny capacity
    await db.update(schema.sections).set({ capacity: 1 }).where(eq(schema.sections.id, structure.section.id))

    // Enroll first student -> ok
    await enroll.transitionEnrollment(structure.adminId, ['admin'], structure.enrollment.id, { toStatus: 'enrolled' })

    // Second student -> rejected (capacity reached)
    const denied = enroll.transitionEnrollment(structure.adminId, ['admin'], structure.enrollment2.id, { toStatus: 'enrolled' })
      .catch((e: { statusCode?: number }) => e)
    expect((await denied).statusCode).toBe(422)
  }, 30_000)

  it('a student cannot access another student released grades and draft grades are never visible', async () => {
    process.env.DATABASE_URL = TEST_URL
    const structure = await seedStructure()
    const enroll = await import('../../server/services/enrollment.service')
    const grading = await import('../../server/services/grading.service')

    await enroll.transitionEnrollment(structure.adminId, ['admin'], structure.enrollment.id, { toStatus: 'enrolled' })
    await enroll.transitionEnrollment(structure.adminId, ['admin'], structure.enrollment2.id, { toStatus: 'enrolled' })

    const sheet = await grading.getOrCreateGradeSheet(structure.teacherId, ['teacher'], {
      assignmentId: structure.assignment.id, gradingPeriodId: structure.period.id,
    })
    const components = await grading.listGradeComponents(true)
    const scores: Record<string, number> = {}
    for (const c of components) scores[c.id] = 85
    await grading.updateGradeEntries(structure.teacherId, ['teacher'], sheet!.id, [
      { enrollmentId: structure.enrollment.id, scores },
    ])

    // Draft: no student sees anything
    expect((await grading.listReleasedGradesForStudent(structure.studentId, structure.year.id)).length).toBe(0)
    expect((await grading.listReleasedGradesForStudent(structure.student2Id, structure.year.id)).length).toBe(0)

    // Another teacher cannot enter grades for this assignment
    const denied = grading.updateGradeEntries(structure.teacher2Id, ['teacher'], sheet!.id, [
      { enrollmentId: structure.enrollment.id, scores: {} },
    ]).catch((e: { statusCode?: number }) => e)
    expect((await denied).statusCode).toBe(403)

    // Finalize -> released
    await grading.transitionGradeSheet(structure.teacherId, ['teacher'], sheet!.id, { toStatus: 'submitted' })
    await grading.transitionGradeSheet(structure.adminId, ['admin'], sheet!.id, { toStatus: 'finalized' })

    // Only the enrolled student with an entry sees the grade
    const studentGrades = await grading.listReleasedGradesForStudent(structure.studentId, structure.year.id)
    expect(studentGrades.length).toBe(1)
    expect(studentGrades[0]!.finalScore).toBe(85)

    // Finalized sheet cannot be edited
    const editDenied = grading.updateGradeEntries(structure.teacherId, ['teacher'], sheet!.id, [
      { enrollmentId: structure.enrollment.id, scores: {} },
    ]).catch((e: { statusCode?: number }) => e)
    expect((await editDenied).statusCode).toBe(422)
  }, 30_000)

  it('enrollment transitions enforce legal state machine and ownership', async () => {
    process.env.DATABASE_URL = TEST_URL
    const structure = await seedStructure()
    const enroll = await import('../../server/services/enrollment.service')

    // A student cannot approve their own enrollment
    const studentDenied = enroll.transitionEnrollment(structure.studentId, ['student'], structure.enrollment.id, { toStatus: 'approved' })
      .catch((e: { statusCode?: number }) => e)
    expect((await studentDenied).statusCode).toBe(403)

    // Registrar cannot jump directly to completed (illegal transition)
    const illegal = enroll.transitionEnrollment(structure.registrarId, ['registrar'], structure.enrollment.id, { toStatus: 'completed' })
      .catch((e: { statusCode?: number }) => e)
    expect((await illegal).statusCode).toBe(422)

    // Duplicate active enrollment for the same student/year is rejected
    const dup = enroll.createEnrollment(structure.adminId, ['admin'], {
      studentUserId: structure.studentId, academicYearId: structure.year.id, gradeLevelId: structure.gradeLevel.id,
    }).catch((e: { statusCode?: number }) => e)
    expect((await dup).statusCode).toBe(409)

    // Rejected enrollments still allow a fresh one (partial unique index)
    await enroll.transitionEnrollment(structure.adminId, ['admin'], structure.enrollment.id, { toStatus: 'rejected', note: 'declined' })
    const fresh = await enroll.createEnrollment(structure.adminId, ['admin'], {
      studentUserId: structure.studentId, academicYearId: structure.year.id, gradeLevelId: structure.gradeLevel.id,
    })
    expect(fresh.status).toBe('pending')
  }, 30_000)

  it('grade transitions cannot be skipped by students and audit logs are written', async () => {
    process.env.DATABASE_URL = TEST_URL
    const structure = await seedStructure()
    const enroll = await import('../../server/services/enrollment.service')
    const grading = await import('../../server/services/grading.service')

    await enroll.transitionEnrollment(structure.adminId, ['admin'], structure.enrollment.id, { toStatus: 'enrolled' })

    const sheet = await grading.getOrCreateGradeSheet(structure.teacherId, ['teacher'], {
      assignmentId: structure.assignment.id, gradingPeriodId: structure.period.id,
    })

    // Teacher cannot finalize directly (must submit first) -> student cannot do anything
    const teacherSkip = grading.transitionGradeSheet(structure.teacherId, ['teacher'], sheet!.id, { toStatus: 'finalized' })
      .catch((e: { statusCode?: number }) => e)
    expect((await teacherSkip).statusCode).toBe(403)

    // Student cannot transition at all
    const studentSkip = grading.transitionGradeSheet(structure.studentId, ['student'], sheet!.id, { toStatus: 'submitted' })
      .catch((e: { statusCode?: number }) => e)
    expect((await studentSkip).statusCode).toBe(403)

    await grading.transitionGradeSheet(structure.teacherId, ['teacher'], sheet!.id, { toStatus: 'submitted' })
    const audits = await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.action, 'grade_sheet.submitted'))
    expect(audits.length).toBe(1)
  }, 30_000)
})

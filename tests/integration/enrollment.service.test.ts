import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { eq } from 'drizzle-orm'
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
  await db.delete(schema.enrollmentEvents)
  await db.delete(schema.enrollments)
  await db.delete(schema.registrationStatusHistory)
  await db.delete(schema.registrationApplications)
  await db.delete(schema.teacherAssignments)
  await db.delete(schema.sections)
  await db.delete(schema.subjects)
  await db.delete(schema.gradingPeriods)
  await db.delete(schema.academicYears)
  await db.delete(schema.gradeLevels)
  await db.delete(schema.auditLogs)
  await db.delete(schema.authTokens)
  await db.delete(schema.sessions)
  await db.delete(schema.studentProfiles)
  await db.delete(schema.userRoles)
  await db.delete(schema.users)
})

describe('enrollment service (integration)', () => {
  it('creates enrollment from an approved application and walks the full workflow', async () => {
    process.env.DATABASE_URL = TEST_URL

    const reg = await import('../../server/services/registration.service')
    const acad = await import('../../server/services/academic.service')
    const svc = await import('../../server/services/enrollment.service')

    const [registrar] = await db.insert(schema.users).values({
      email: 'reg2@test.dev', passwordHash: 'h', firstName: 'Staff', lastName: 'Reg', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    const [registrarRole] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, 'registrar'))
    await db.insert(schema.userRoles).values({ userId: registrar.id, roleId: registrarRole.id })

    const [grade] = await db.insert(schema.gradeLevels).values({ name: 'Grade 7', sortOrder: 7 }).returning({ id: schema.gradeLevels.id })
    const [year] = await db.insert(schema.academicYears).values({
      name: '2099-2099', startDate: '2099-06-01', endDate: '2099-03-31', isCurrent: true,
    }).returning({ id: schema.academicYears.id })

    const [student] = await db.insert(schema.users).values({
      email: 'stu@test.dev', passwordHash: 'h', firstName: 'Student', lastName: 'One', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    const [studentRole] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, 'student'))
    await db.insert(schema.userRoles).values({ userId: student.id, roleId: studentRole.id })

    const app = await reg.submitApplication(student.id, { academicYearId: year.id, intendedGradeLevelId: grade.id })
    await reg.transitionApplication(registrar.id, ['registrar'], app.id, { toStatus: 'approved', note: 'OK' })

    const section = await acad.createSection(registrar.id, {
      academicYearId: year.id, gradeLevelId: grade.id, name: 'Section A', capacity: 30,
    })

    const denied = svc.createEnrollment(registrar.id, ['student'], {
      applicationId: app.id, academicYearId: year.id, gradeLevelId: grade.id,
    }).catch((e: { statusCode?: number }) => e)
    expect((await denied).statusCode).toBe(403)

    const enrollment = await svc.createEnrollment(registrar.id, ['registrar'], {
      applicationId: app.id, academicYearId: year.id, gradeLevelId: grade.id, sectionId: section.id,
    })
    expect(enrollment.status).toBe('pending')

    const dup = svc.createEnrollment(registrar.id, ['registrar'], {
      applicationId: app.id, academicYearId: year.id, gradeLevelId: grade.id,
    }).catch((e: { statusCode?: number }) => e)
    expect((await dup).statusCode).toBe(409)

    await svc.transitionEnrollment(registrar.id, ['registrar'], enrollment.id, { toStatus: 'enrolled', note: 'Assigned section' })
    const afterEnroll = await svc.getEnrollment(enrollment.id)
    expect(afterEnroll!.status).toBe('enrolled')
    expect(afterEnroll!.sectionName).toBe('Section A')

    await svc.transitionEnrollment(registrar.id, ['registrar'], enrollment.id, { toStatus: 'completed', note: 'Finished year' })
    const afterComplete = await svc.getEnrollment(enrollment.id)
    expect(afterComplete!.status).toBe('completed')
    expect(afterComplete!.events.length).toBeGreaterThanOrEqual(3)

    const my = await svc.listMyEnrollments(student.id)
    expect(my.length).toBe(1)

    const [audit] = await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.action, 'enrollment.enrolled'))
    expect(audit).toBeDefined()
  }, 30_000)
})

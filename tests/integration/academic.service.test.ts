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

afterAll(async () => {
  await client.end()
})

beforeEach(async () => {
  await db.delete(schema.teacherAssignments)
  await db.delete(schema.sections)
  await db.delete(schema.subjects)
  await db.delete(schema.programs)
  await db.delete(schema.gradingPeriods)
  await db.delete(schema.academicYears)
  await db.delete(schema.gradeLevels)
})

describe('academic service (integration)', () => {
  it('manages academic years, periods, grade levels, sections, subjects, and assignments with invariants', async () => {
    process.env.DATABASE_URL = TEST_URL

    const svc = await import('../../server/services/academic.service')

    const [adminUser] = await db.insert(schema.users).values({
      email: 'admin-test@test.dev', passwordHash: 'x', firstName: 'Admin', lastName: 'Test', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    const adminId = adminUser.id

    const year1 = await svc.createAcademicYear(adminId, {
      name: '2099-2099', startDate: '2099-06-01', endDate: '2099-03-31', setCurrent: true,
    })
    expect(year1.isCurrent).toBe(true)

    const year2 = await svc.createAcademicYear(adminId, {
      name: '2098-2098', startDate: '2098-06-01', endDate: '2098-03-31', setCurrent: true,
    })
    expect(year2.isCurrent).toBe(true)
    const [year1After] = await db.select().from(schema.academicYears).where(eq(schema.academicYears.name, '2099-2099'))
    expect(year1After.isCurrent).toBe(false)

    const dup = svc.createAcademicYear(adminId, {
      name: '2099-2099', startDate: '2099-06-01', endDate: '2099-12-31',
    }).catch((e: { statusCode?: number }) => e)
    expect((await dup).statusCode).toBe(409)

    const p1 = await svc.createGradingPeriod(adminId, {
      academicYearId: year2.id, name: 'Quarter 1', sortOrder: 1,
      startDate: '2098-06-01', endDate: '2098-08-15', setCurrent: true,
    })
    expect(p1.isCurrent).toBe(true)

    const gl = await svc.createGradeLevel(adminId, { name: 'Grade 99', sortOrder: 99 })

    const subj = await svc.createSubject(adminId, {
      code: 'TEST99', name: 'Test subject 99', gradeLevelId: gl.id, isActive: true,
    })

    const section = await svc.createSection(adminId, {
      academicYearId: year2.id, gradeLevelId: gl.id, name: 'Section A', capacity: 30,
    })

    const [teacherUser] = await db.insert(schema.users).values({
      email: 't@test.dev', passwordHash: 'x', firstName: 'T', lastName: 'User', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    const [teacherRole] = await db.select().from(schema.roles).where(eq(schema.roles.key, 'teacher'))
    await db.insert(schema.userRoles).values({ userId: teacherUser.id, roleId: teacherRole.id })

    const ta = await svc.createTeacherAssignment(adminId, {
      teacherUserId: teacherUser.id, subjectId: subj.id, sectionId: section.id, academicYearId: year2.id,
    })
    expect(ta.isActive).toBe(true)

    const dupTa = svc.createTeacherAssignment(adminId, {
      teacherUserId: teacherUser.id, subjectId: subj.id, sectionId: section.id, academicYearId: year2.id,
    }).catch((e: { statusCode?: number }) => e)
    expect((await dupTa).statusCode).toBe(409)

    const noTeacherRole = svc.createTeacherAssignment(adminId, {
      teacherUserId: '00000000-0000-0000-0000-000000000000', subjectId: subj.id, sectionId: section.id, academicYearId: year2.id,
    }).catch((e: { statusCode?: number }) => e)
    expect((await noTeacherRole).statusCode).toBe(422)

    await svc.deleteTeacherAssignment(adminId, ta.id)
    await svc.deleteSubject(adminId, subj.id)
    await svc.deleteSection(adminId, section.id)
    await svc.deleteGradeLevel(adminId, gl.id)
  }, 30_000)
})

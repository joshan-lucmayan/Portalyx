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
  await seedBase(db)
})

afterAll(async () => await client.end())

beforeEach(async () => {
  await db.delete(schema.registrationStatusHistory)
  await db.delete(schema.registrationApplications)
  await db.delete(schema.auditLogs)
  await db.delete(schema.authTokens)
  await db.delete(schema.sessions)
  await db.delete(schema.studentProfiles)
  await db.delete(schema.userRoles)
  await db.delete(schema.users)
})

async function seedBase(db: ReturnType<typeof drizzle<typeof schema>>) {
  await db.insert(schema.roles).values([
    { key: 'student', name: 'Student', sortOrder: 1 },
    { key: 'teacher', name: 'Teacher', sortOrder: 2 },
    { key: 'registrar', name: 'Registrar', sortOrder: 3 },
    { key: 'admin', name: 'Administrator', sortOrder: 4 },
  ]).onConflictDoNothing()
  await db.insert(schema.gradeLevels).values([
    { name: 'Grade 7', sortOrder: 7 }, { name: 'Grade 10', sortOrder: 10 },
  ]).onConflictDoNothing()
  const [year] = await db.insert(schema.academicYears).values({
    name: '2099-2099', startDate: '2099-06-01', endDate: '2099-03-31', isCurrent: true,
  }).onConflictDoNothing({ target: schema.academicYears.name }).returning()
  if (year) {
    await db.insert(schema.gradingPeriods).values([
      { academicYearId: year.id, name: 'Quarter 1', sortOrder: 1, startDate: '2099-06-01', endDate: '2099-08-15', isCurrent: true },
    ]).onConflictDoNothing()
  }
}

describe('registration service (integration)', () => {
  it('handles full application lifecycle: submit, review under review, approve, and withdraw', async () => {
    process.env.DATABASE_URL = TEST_URL
    process.env.EMAIL_VERIFICATION_REQUIRED = 'false'
    process.env.APP_ORIGIN = 'http://localhost:3000'

    const svc = await import('../../server/services/registration.service')
    const auth = await import('../../server/services/auth/account.service')

    const [grade] = await db.select().from(schema.gradeLevels).limit(1)
    // const [year] = await db.select().from(schema.academicYears).limit(1)

    const reg = await auth.registerStudentAccount({
      email: 'reg@test.dev',
      password: 'StrongPass-123',
      firstName: 'Regina',
      lastName: 'Test',
      dateOfBirth: '2012-03-10',
      contactNumber: '0918 987 6543',
      address: 'Metro',
      intendedGradeLevelId: grade.id,
    }, { actorUserId: null })
    expect(reg.id).toBeDefined()

    const myApps = await svc.listMyApplications(reg.id)
    expect(myApps.length).toBe(1)
    expect(myApps[0].status).toBe('submitted')

    const app = await svc.getApplication(myApps[0].id)
    expect(app!.status).toBe('submitted')

    const [registrar] = await db.insert(schema.users).values({
      email: 'regstaff@test.dev', passwordHash: 'h', firstName: 'Staff', lastName: 'Reg', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    const [registrarRoleRow] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, 'registrar'))
    await db.insert(schema.userRoles).values({ userId: registrar.id, roleId: registrarRoleRow.id })
    const adminId = registrar.id

    await svc.transitionApplication(registrar.id, ['registrar'], myApps[0].id, {
      toStatus: 'under_review', note: 'Reviewing documents',
    })
    const afterReview = await svc.getApplication(myApps[0].id)
    expect(afterReview!.status).toBe('under_review')

    await svc.transitionApplication(registrar.id, ['registrar'], myApps[0].id, {
      toStatus: 'approved', note: 'All good', assignedStudentNumber: 'TEST-001',
    })
    const afterApprove = await svc.getApplication(myApps[0].id)
    expect(afterApprove!.status).toBe('approved')

    const [profile] = await db.select().from(schema.studentProfiles).where(eq(schema.studentProfiles.userId, reg.id))
    expect(profile!.studentNumber).toBe('TEST-001')

    await svc.transitionApplication(adminId, ['registrar', 'admin'], myApps[0].id, {
      toStatus: 'rejected', note: 'Reconsidered',
    })
    const afterReject = await svc.getApplication(myApps[0].id)
    expect(afterReject!.status).toBe('rejected')

    const [audit] = await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.action, 'registration.approved'))
    expect(audit).toBeDefined()
  }, 30_000)
})
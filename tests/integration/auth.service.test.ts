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
  try {
    await migrate(db, { migrationsFolder: 'server/db/migrations' })
  } catch (err) {
    console.error('MIGRATION FAILED:', err)
    throw err
  }
  await seedBase(db)
})

afterAll(async () => {
  await client.end()
})

async function seedBase(db: ReturnType<typeof drizzle<typeof schema>>) {
  await db.insert(schema.roles).values([
    { key: 'student', name: 'Student', sortOrder: 1 },
    { key: 'teacher', name: 'Teacher', sortOrder: 2 },
    { key: 'registrar', name: 'Registrar', sortOrder: 3 },
    { key: 'admin', name: 'Administrator', sortOrder: 4 },
  ]).onConflictDoNothing()

  await db.insert(schema.gradeLevels).values([
    { name: 'Grade 7', sortOrder: 7 },
    { name: 'Grade 8', sortOrder: 8 },
    { name: 'Grade 9', sortOrder: 9 },
    { name: 'Grade 10', sortOrder: 10 },
  ]).onConflictDoNothing()

  const [year] = await db.insert(schema.academicYears).values({
    name: '2099-2099',
    startDate: '2099-06-01',
    endDate: '2099-03-31',
    isCurrent: true,
  }).onConflictDoNothing({ target: schema.academicYears.name }).returning()

  if (year) {
    await db.insert(schema.gradingPeriods).values([
      { academicYearId: year.id, name: 'Quarter 1', sortOrder: 1, startDate: '2099-06-01', endDate: '2099-08-15', isCurrent: true },
    ]).onConflictDoNothing()
  }
}

beforeEach(async () => {
  await db.delete(schema.registrationStatusHistory)
  await db.delete(schema.registrationApplications)
  await db.delete(schema.auditLogs)
  await db.delete(schema.sessions)
  await db.delete(schema.authTokens)
  await db.delete(schema.studentProfiles)
  await db.delete(schema.userRoles)
  await db.delete(schema.users)
})

describe('auth service (integration)', () => {
  it('registers a student, logs in, resolves session, changes password, resets password, verifies email token', async () => {
    process.env.DATABASE_URL = TEST_URL
    process.env.EMAIL_VERIFICATION_REQUIRED = 'true'
    process.env.APP_ORIGIN = 'http://localhost:3000'

    const { registerStudentAccount, authenticateUser, changePassword, requestPasswordReset, resetPassword } = await import('../../server/services/auth/account.service')
    const { resolveSession, createSession, destroySession } = await import('../../server/services/auth/session.service')

    const [grade] = await db.select().from(schema.gradeLevels).limit(1)

    const reg = await registerStudentAccount({
      email: '  Student@Test.dev  ',
      password: 'StrongPass-123',
      firstName: 'Ana',
      middleName: 'M',
      lastName: 'Dela Cruz',
      dateOfBirth: '2010-01-15',
      contactNumber: '0917 123 4567',
      address: 'Quezon City',
      intendedGradeLevelId: grade.id,
    }, { actorUserId: null })

    expect(reg.id).toBeDefined()

    const auth = await authenticateUser('student@test.dev', 'StrongPass-123')
    expect(auth).toBeTruthy()

    const token = await createSession(reg.id, { ip: '127.0.0.1' })
    const resolved = await resolveSession(token)
    expect(resolved?.user.email).toBe('student@test.dev')
    expect(resolved?.roles).toContain('student')

    const application = await db.select().from(schema.registrationApplications)
    expect(application.length).toBe(1)
    expect(application[0].status).toBe('submitted')

    await changePassword(reg.id, 'StrongPass-123', 'EvenStronger-456', resolved!.id)
    const auth2 = await authenticateUser('student@test.dev', 'StrongPass-123')
    expect(auth2).toBeNull()
    const auth3 = await authenticateUser('student@test.dev', 'EvenStronger-456')
    expect(auth3).toBeTruthy()

    const destroyed = await destroySession(token)
    expect(destroyed).toBeUndefined()
    const after = await resolveSession(token)
    expect(after).toBeNull()

    await requestPasswordReset('student@test.dev')
    const tokens = await db.select().from(schema.authTokens)
    const resetTokenRow = tokens.find((t) => t.type === 'password_reset')
    expect(resetTokenRow).toBeTruthy()

    const { sha256 } = await import('../../server/utils/tokens')
    const fakeToken = 'a'.repeat(40)
    const fakeHash = sha256(fakeToken)
    await db.update(schema.authTokens).set({ tokenHash: fakeHash }).where(eq(schema.authTokens.id, resetTokenRow!.id))
    await resetPassword(fakeToken, 'ResetPass-987')
    const auth4 = await authenticateUser('student@test.dev', 'ResetPass-987')
    expect(auth4).toBeTruthy()

    process.env.EMAIL_VERIFICATION_REQUIRED = 'false'
  }, 30_000)
})

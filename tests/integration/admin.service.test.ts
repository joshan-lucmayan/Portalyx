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
  await db.delete(schema.notifications)
  await db.delete(schema.announcements)
  await db.delete(schema.auditLogs)
  await db.delete(schema.authTokens)
  await db.delete(schema.sessions)
  await db.delete(schema.studentProfiles)
  await db.delete(schema.teacherProfiles)
  await db.delete(schema.userRoles)
  await db.delete(schema.users)
})

describe('admin service (integration)', () => {
  it('manages users, roles, and lists audit logs', async () => {
    process.env.DATABASE_URL = TEST_URL

    const svc = await import('../../server/services/admin.service')

    const [admin] = await db.insert(schema.users).values({
      email: 'adm1@test.dev', passwordHash: 'h', firstName: 'Ad', lastName: 'Min', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    const [adminRole] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, 'admin'))
    await db.insert(schema.userRoles).values({ userId: admin.id, roleId: adminRole.id })

    const [user] = await db.insert(schema.users).values({
      email: 'stu1@test.dev', passwordHash: 'h', firstName: 'Stu', lastName: 'Den', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    const [studentRole] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, 'student'))
    await db.insert(schema.userRoles).values({ userId: user.id, roleId: studentRole.id })

    // Listing + search + role filter
    const all = await svc.listUsers()
    expect(all.length).toBe(2)
    const found = await svc.listUsers({ search: 'stu1' })
    expect(found.length).toBe(1)
    const byRole = await svc.listUsers({ role: 'student' })
    expect(byRole.length).toBe(1)
    expect(byRole[0]!.id).toBe(user.id)

    // Update roles and status
    const [teacherRole] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, 'teacher'))
    void teacherRole
    const updated = await svc.updateUser(admin.id, user.id, {
      roles: ['student', 'teacher'],
      status: 'suspended',
      firstName: 'Stu',
    })
    expect(updated.status).toBe('suspended')
    expect(updated.roles).toContain('teacher')

    const detail = await svc.getUserDetail(user.id)
    expect(detail.roles.sort()).toEqual(['student', 'teacher'])

    // Cannot deactivate self
    const selfDenied = svc.updateUser(admin.id, admin.id, { status: 'deactivated' })
      .catch((e: { statusCode?: number }) => e)
    expect((await selfDenied).statusCode).toBe(422)

    // Audit log listing reflects actions
    const logs = await svc.listAuditLogs({ limit: 50 })
    expect(logs.some((l) => l.action === 'user.update')).toBe(true)

    const byAction = await svc.listAuditLogs({ action: 'user.update' })
    expect(byAction.length).toBeGreaterThanOrEqual(1)
  }, 30_000)

  it('manages grade component CRUD with audit', async () => {
    process.env.DATABASE_URL = TEST_URL

    const grading = await import('../../server/services/grading.service')
    const svc = await import('../../server/services/admin.service')

    const [admin] = await db.insert(schema.users).values({
      email: 'adm2@test.dev', passwordHash: 'h', firstName: 'Ad', lastName: 'Two', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    const [adminRole] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, 'admin'))
    await db.insert(schema.userRoles).values({ userId: admin.id, roleId: adminRole.id })

    const comp = await grading.createGradeComponent(admin.id, {
      code: 'EX', name: 'Exam', defaultWeight: 30, sortOrder: 9, isActive: true,
    })
    expect(comp.code).toBe('EX')

    const dup = grading.createGradeComponent(admin.id, {
      code: 'EX', name: 'Another', defaultWeight: 10, sortOrder: 1, isActive: true,
    }).catch((e: { statusCode?: number }) => e)
    expect((await dup).statusCode).toBe(409)

    await grading.updateGradeComponent(admin.id, comp.id, { defaultWeight: 25, isActive: false })
    const updated = await grading.listGradeComponents(false)
    expect(updated.find((c) => c.code === 'EX')!.defaultWeight).toBe(25)

    const active = await grading.listGradeComponents(true)
    expect(active.find((c) => c.code === 'EX')).toBeUndefined()

    await grading.deleteGradeComponent(admin.id, comp.id)
    expect((await grading.listGradeComponents(false)).find((c) => c.code === 'EX')).toBeUndefined()

    const logs = await svc.listAuditLogs({ resourceType: 'grade_component' })
    expect(logs.some((l) => l.action === 'grade_component.delete')).toBe(true)
  }, 30_000)
})

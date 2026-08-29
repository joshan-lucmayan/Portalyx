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
  await db.delete(schema.userRoles)
  await db.delete(schema.users)
})

describe('announcements and notifications (integration)', () => {
  it('manages the announcement lifecycle and targets audiences', async () => {
    process.env.DATABASE_URL = TEST_URL

    const svc = await import('../../server/services/announcement.service')

    const [admin] = await db.insert(schema.users).values({
      email: 'ann-admin@test.dev', passwordHash: 'h', firstName: 'Ann', lastName: 'Admin', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    const [adminRole] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, 'admin'))
    await db.insert(schema.userRoles).values({ userId: admin.id, roleId: adminRole.id })

    const created = await svc.createAnnouncement(admin.id, {
      title: 'Enrollment open',
      body: 'Enrollment for the new school year is now open.',
      audience: ['student'],
      pinned: true,
      publishNow: false,
    })
    expect(created.status).toBe('draft')

    // Draft is not visible to students
    const draftVisible = await svc.listPublishedAnnouncementsForRoles(['student'])
    expect(draftVisible.length).toBe(0)

    // Publish
    await svc.transitionAnnouncement(admin.id, created.id, 'published')
    const visible = await svc.listPublishedAnnouncementsForRoles(['student'])
    expect(visible.length).toBe(1)
    expect(visible[0]!.title).toBe('Enrollment open')

    // Not visible to teachers (audience mismatch)
    const teacherVisible = await svc.listPublishedAnnouncementsForRoles(['teacher'])
    expect(teacherVisible.length).toBe(0)

    // Audience 'all' is visible to everyone
    const allAnn = await svc.createAnnouncement(admin.id, {
      title: 'Holiday', body: 'No classes.', audience: ['all'], pinned: false, publishNow: true,
    })
    expect(allAnn.status).toBe('published')
    expect((await svc.listPublishedAnnouncementsForRoles(['teacher'])).length).toBe(1)

    // Expired announcements are hidden
    const expired = await svc.createAnnouncement(admin.id, {
      title: 'Expired', body: 'Past.', audience: ['all'], pinned: false, publishNow: true,
      expiresAt: new Date(Date.now() - 86_400_000).toISOString(),
    })
    void expired
    const visibleAfterExpiry = await svc.listPublishedAnnouncementsForRoles(['student'])
    expect(visibleAfterExpiry.find((a) => a.title === 'Expired')).toBeUndefined()

    // Update + archive + delete
    await svc.updateAnnouncement(admin.id, created.id, { pinned: false })
    await svc.transitionAnnouncement(admin.id, created.id, 'archived')
    expect((await svc.listPublishedAnnouncementsForRoles(['student'])).find((a) => a.id === created.id)).toBeUndefined()
    await svc.deleteAnnouncement(admin.id, created.id)
    const staffList = await svc.listAnnouncements({ status: 'all' })
    expect(staffList.find((a) => a.id === created.id)).toBeUndefined()

    const [audit] = await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.action, 'announcement.published'))
    expect(audit).toBeDefined()
  }, 30_000)

  it('creates notifications per user and marks them read', async () => {
    process.env.DATABASE_URL = TEST_URL

    const ann = await import('../../server/services/announcement.service')
    const notif = await import('../../server/services/notification.service')

    const [registrar] = await db.insert(schema.users).values({
      email: 'n-reg@test.dev', passwordHash: 'h', firstName: 'N', lastName: 'Reg', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    const [registrarRole] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, 'registrar'))
    await db.insert(schema.userRoles).values({ userId: registrar.id, roleId: registrarRole.id })

    const [s1] = await db.insert(schema.users).values({
      email: 'n-s1@test.dev', passwordHash: 'h', firstName: 'N', lastName: 'One', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    const [studentRole] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, 'student'))
    await db.insert(schema.userRoles).values({ userId: s1.id, roleId: studentRole.id })

    const [s2] = await db.insert(schema.users).values({
      email: 'n-s2@test.dev', passwordHash: 'h', firstName: 'N', lastName: 'Two', status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    await db.insert(schema.userRoles).values({ userId: s2.id, roleId: studentRole.id })

    await ann.notifyRoles(['student'], { title: 'Grades released', body: 'Q1 grades are out.' })
    await ann.notifyUser(s1.id, { title: 'Welcome', body: 'Hi!' })

    const s1Notifs = await notif.listNotifications(s1.id)
    expect(s1Notifs.length).toBe(2)
    const s2Notifs = await notif.listNotifications(s2.id)
    expect(s2Notifs.length).toBe(1)

    expect(await notif.countUnread(s1.id)).toBe(2)
    await notif.markNotificationRead(s1.id, s1Notifs[0]!.id)
    expect(await notif.countUnread(s1.id)).toBe(1)
    await notif.markAllNotificationsRead(s1.id)
    expect(await notif.countUnread(s1.id)).toBe(0)

    const unreadOnly = await notif.listNotifications(s1.id, { unreadOnly: true })
    expect(unreadOnly.length).toBe(0)
  }, 30_000)
})

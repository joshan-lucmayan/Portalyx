import 'dotenv/config'
import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { eq } from 'drizzle-orm'
import * as schema from '../server/db/schema'
import { hashPassword } from '../server/services/auth/password.service'

const TEST_URL = process.env.E2E_DATABASE_URL || 'postgres://portalyx_test:portalyx_test@localhost:5432/portalyx_test'

async function main() {
  const client = postgres(TEST_URL, { max: 4 })
  const db = drizzle(client, { schema })

  console.log('[e2e-seed] Resetting schema...')
  await client`DROP SCHEMA IF EXISTS drizzle CASCADE`
  await client`DROP SCHEMA IF EXISTS public CASCADE`
  await client`CREATE SCHEMA public`
  await client`GRANT ALL ON SCHEMA public TO portalyx_test`
  await migrate(db, { migrationsFolder: 'server/db/migrations' })

  await db.insert(schema.roles).values([
    { key: 'student', name: 'Student', description: 'Enrolled student', sortOrder: 1 },
    { key: 'teacher', name: 'Teacher', description: 'Teaching staff', sortOrder: 2 },
    { key: 'registrar', name: 'Registrar', description: 'Enrollment and records staff', sortOrder: 3 },
    { key: 'admin', name: 'Administrator', description: 'System administrator', sortOrder: 4 },
  ]).onConflictDoNothing()

  const levels = ['Kindergarten', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12']
  for (let i = 0; i < levels.length; i++) {
    await db.insert(schema.gradeLevels).values({ name: levels[i]!, sortOrder: i }).onConflictDoNothing()
  }

  await db.insert(schema.gradeComponents).values([
    { code: 'WW', name: 'Written Works', defaultWeight: '40.00', sortOrder: 1 },
    { code: 'PT', name: 'Performance Tasks', defaultWeight: '40.00', sortOrder: 2 },
    { code: 'QA', name: 'Quarterly Assessment', defaultWeight: '20.00', sortOrder: 3 },
  ]).onConflictDoNothing()

  const [year] = await db.insert(schema.academicYears).values({
    name: '2026-2027', startDate: '2026-06-01', endDate: '2027-03-31', isCurrent: true,
  }).returning({ id: schema.academicYears.id })
  const yearId = year!.id

  await db.insert(schema.gradingPeriods).values([
    { academicYearId: yearId, name: 'Quarter 1', sortOrder: 1, startDate: '2026-06-01', endDate: '2026-08-15', isCurrent: true },
    { academicYearId: yearId, name: 'Quarter 2', sortOrder: 2, startDate: '2026-08-16', endDate: '2026-10-31', isCurrent: false },
    { academicYearId: yearId, name: 'Quarter 3', sortOrder: 3, startDate: '2026-11-01', endDate: '2027-01-15', isCurrent: false },
    { academicYearId: yearId, name: 'Quarter 4', sortOrder: 4, startDate: '2027-01-16', endDate: '2027-03-31', isCurrent: false },
  ])

  const [grade7] = await db.select({ id: schema.gradeLevels.id }).from(schema.gradeLevels).where(eq(schema.gradeLevels.name, 'Grade 7'))

  async function createUser(email: string, password: string, firstName: string, lastName: string, roleKey: string) {
    const [role] = await db.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, roleKey))
    const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email))
    if (existing) return existing.id
    const passwordHash = await hashPassword(password)
    const [user] = await db.insert(schema.users).values({
      email, passwordHash, firstName, middleName: null, lastName, status: 'active', emailVerifiedAt: new Date(),
    }).returning({ id: schema.users.id })
    await db.insert(schema.userRoles).values({ userId: user!.id, roleId: role!.id })
    return user!.id
  }

  await createUser('admin@portalyx.test', 'Portalyx!Admin2026', 'System', 'Administrator', 'admin')
  await createUser('registrar@portalyx.test', 'Portalyx!Registrar2026', 'School', 'Registrar', 'registrar')
  const teacherId = await createUser('teacher@portalyx.test', 'Portalyx!Teacher2026', 'Tina', 'Teacher', 'teacher')
  const studentId = await createUser('student@portalyx.test', 'Portalyx!Student2026', 'Sara', 'Student', 'student')
  const applicantId = await createUser('applicant@portalyx.test', 'Portalyx!Applicant2026', 'Ana', 'Applicant', 'student')

  await db.insert(schema.studentProfiles).values({
    userId: studentId,
    studentNumber: '2026-0001',
    dateOfBirth: new Date('2013-05-15'),
    contactNumber: '0917 000 0000',
    address: '1 Test Street, Test City',
  })
  await db.insert(schema.studentProfiles).values({
    userId: applicantId,
    studentNumber: null,
    dateOfBirth: new Date('2013-08-01'),
    contactNumber: '0917 111 2222',
    address: '2 Test Street, Test City',
  })

  const [subject] = await db.insert(schema.subjects).values({
    code: 'MATH7', name: 'Mathematics 7', gradeLevelId: grade7!.id, isActive: true,
  }).returning({ id: schema.subjects.id })

  const [section] = await db.insert(schema.sections).values({
    academicYearId: yearId, gradeLevelId: grade7!.id, name: 'Rizal', capacity: 40, adviserUserId: teacherId,
  }).returning({ id: schema.sections.id })

  await db.insert(schema.teacherAssignments).values({
    teacherUserId: teacherId, subjectId: subject!.id, sectionId: section!.id, academicYearId: yearId, isActive: true,
  })

  const [app] = await db.insert(schema.registrationApplications).values({
    userId: studentId, academicYearId: yearId, intendedGradeLevelId: grade7!.id, status: 'approved', submittedAt: new Date(),
    reviewedAt: new Date(), decidedAt: new Date(), reviewNote: 'Approved during e2e seed',
  }).returning({ id: schema.registrationApplications.id })
  await db.insert(schema.registrationStatusHistory).values({
    applicationId: app!.id, fromStatus: null, toStatus: 'submitted', actorUserId: studentId, note: 'Application submitted',
  })
  await db.insert(schema.registrationStatusHistory).values({
    applicationId: app!.id, fromStatus: 'submitted', toStatus: 'approved', actorUserId: studentId, note: 'Approved',
  })

  // Ana Applicant: submitted application awaiting registrar review
  const [pendingApp] = await db.insert(schema.registrationApplications).values({
    userId: applicantId, academicYearId: yearId, intendedGradeLevelId: grade7!.id, status: 'submitted', submittedAt: new Date(),
  }).returning({ id: schema.registrationApplications.id })
  await db.insert(schema.registrationStatusHistory).values({
    applicationId: pendingApp!.id, fromStatus: null, toStatus: 'submitted', actorUserId: applicantId, note: 'Application submitted',
  })

  await db.insert(schema.enrollments).values({
    studentUserId: studentId, academicYearId: yearId, gradeLevelId: grade7!.id, sectionId: section!.id,
    status: 'enrolled', enrolledAt: new Date(), decidedByUserId: null,
  })

  console.log('[e2e-seed] Seeded admin/registrar/teacher/student + structure. (admin/registrar ids kept for reference)')
  await client.end()
}

main().catch((err) => {
  console.error('[e2e-seed] Failed:', err)
  process.exit(1)
})

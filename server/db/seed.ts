import { useDb } from './index'
import * as schema from './schema'
import { eq } from 'drizzle-orm'
import { hashPassword } from '../services/auth/password.service'
import type { DB } from './index'

async function main() {
  const db = useDb()

  console.log('Seeding database...')

  await db.transaction(async (tx) => {
    await seedRoles(tx)
    await seedGradeLevels(tx)
    await seedGradeComponents(tx)
    await seedAcademicStructure(tx)
    await seedUsers(tx)
  })

  console.log('Seeding completed successfully')
  process.exit(0)
}

async function seedRoles(tx: DB) {
  const roles = [
    { key: 'student', name: 'Student', description: 'Enrolled student', sortOrder: 1 },
    { key: 'teacher', name: 'Teacher', description: 'Teaching staff', sortOrder: 2 },
    { key: 'registrar', name: 'Registrar', description: 'Enrollment and records staff', sortOrder: 3 },
    { key: 'admin', name: 'Administrator', description: 'System administrator', sortOrder: 4 },
  ]

  for (const role of roles) {
    await tx
      .insert(schema.roles)
      .values(role)
      .onConflictDoNothing({ target: schema.roles.key })
  }
}

async function seedGradeLevels(tx: DB) {
  const levels = [
    { name: 'Kindergarten', sortOrder: 0 },
    { name: 'Grade 1', sortOrder: 1 },
    { name: 'Grade 2', sortOrder: 2 },
    { name: 'Grade 3', sortOrder: 3 },
    { name: 'Grade 4', sortOrder: 4 },
    { name: 'Grade 5', sortOrder: 5 },
    { name: 'Grade 6', sortOrder: 6 },
    { name: 'Grade 7', sortOrder: 7 },
    { name: 'Grade 8', sortOrder: 8 },
    { name: 'Grade 9', sortOrder: 9 },
    { name: 'Grade 10', sortOrder: 10 },
    { name: 'Grade 11', sortOrder: 11 },
    { name: 'Grade 12', sortOrder: 12 },
  ]

  for (const level of levels) {
    await tx
      .insert(schema.gradeLevels)
      .values(level)
      .onConflictDoNothing({ target: schema.gradeLevels.name })
  }
}

async function seedGradeComponents(tx: DB) {
  const components = [
    { code: 'WW', name: 'Written Works', defaultWeight: '40.00', sortOrder: 1 },
    { code: 'PT', name: 'Performance Tasks', defaultWeight: '40.00', sortOrder: 2 },
    { code: 'QA', name: 'Quarterly Assessment', defaultWeight: '20.00', sortOrder: 3 },
  ]

  for (const comp of components) {
    await tx
      .insert(schema.gradeComponents)
      .values(comp)
      .onConflictDoNothing({ target: schema.gradeComponents.code })
  }
}

async function seedAcademicStructure(tx: DB) {
  await tx.update(schema.academicYears).set({ isCurrent: false })

  const [year] = await tx
    .insert(schema.academicYears)
    .values({
      name: '2026-2027',
      startDate: '2026-06-01',
      endDate: '2027-03-31',
      isCurrent: true,
    })
    .onConflictDoNothing({ target: schema.academicYears.name })
    .returning({ id: schema.academicYears.id })

  let yearId = year?.id
  if (!yearId) {
    const [existing] = await tx
      .select({ id: schema.academicYears.id })
      .from(schema.academicYears)
      .where(eq(schema.academicYears.name, '2026-2027'))
    yearId = existing?.id
  }

  if (!yearId) return

  const periods = [
    { name: 'Quarter 1', sortOrder: 1, startDate: '2026-06-01', endDate: '2026-08-15', isCurrent: true },
    { name: 'Quarter 2', sortOrder: 2, startDate: '2026-08-16', endDate: '2026-10-31', isCurrent: false },
    { name: 'Quarter 3', sortOrder: 3, startDate: '2026-11-01', endDate: '2027-01-15', isCurrent: false },
    { name: 'Quarter 4', sortOrder: 4, startDate: '2027-01-16', endDate: '2027-03-31', isCurrent: false },
  ]

  for (const p of periods) {
    await tx
      .insert(schema.gradingPeriods)
      .values({ ...p, academicYearId: yearId })
      .onConflictDoNothing({ target: [schema.gradingPeriods.academicYearId, schema.gradingPeriods.name] })
  }
}

async function seedUsers(tx: DB) {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Portalyx!Admin2026'
  const registrarPassword = process.env.SEED_REGISTRAR_PASSWORD || 'Portalyx!Registrar2026'

  const [adminRole] = await tx
    .select({ id: schema.roles.id })
    .from(schema.roles)
    .where(eq(schema.roles.key, 'admin'))

  const [registrarRole] = await tx
    .select({ id: schema.roles.id })
    .from(schema.roles)
    .where(eq(schema.roles.key, 'registrar'))

  const adminEmail = 'admin@portalyx.test'
  const [existingAdmin] = await tx
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, adminEmail))

  if (!existingAdmin) {
    const passwordHash = await hashPassword(adminPassword)
    const [user] = await tx
      .insert(schema.users)
      .values({
        email: adminEmail,
        passwordHash,
        firstName: 'System',
        middleName: null,
        lastName: 'Administrator',
        status: 'active',
        emailVerifiedAt: new Date(),
      })
      .returning({ id: schema.users.id })

    if (adminRole) {
      await tx.insert(schema.userRoles).values({
        userId: user.id,
        roleId: adminRole.id,
      })
    }
    console.log(`Created admin user: ${adminEmail}`)
  }

  const registrarEmail = 'registrar@portalyx.test'
  const [existingRegistrar] = await tx
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, registrarEmail))

  if (!existingRegistrar) {
    const passwordHash = await hashPassword(registrarPassword)
    const [user] = await tx
      .insert(schema.users)
      .values({
        email: registrarEmail,
        passwordHash,
        firstName: 'School',
        middleName: null,
        lastName: 'Registrar',
        status: 'active',
        emailVerifiedAt: new Date(),
      })
      .returning({ id: schema.users.id })

    if (registrarRole) {
      await tx.insert(schema.userRoles).values({
        userId: user.id,
        roleId: registrarRole.id,
      })
    }
    console.log(`Created registrar user: ${registrarEmail}`)
  }
}

main().catch((err) => {
  console.error('Seeding failed:', err)
  process.exit(1)
})
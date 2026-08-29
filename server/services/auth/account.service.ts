import { useDb } from '../../db'
import * as schema from '../../db/schema'
import { and, eq, sql } from 'drizzle-orm'
import { hashPassword, verifyPassword } from './password.service'
import { sendEmailVerification, sendPasswordReset, consumeToken, markTokenUsed } from './mail.service'
import { revokeUserSessions } from './session.service'

export interface RegisterInput {
  email: string
  password: string
  firstName: string
  middleName?: string | null
  lastName: string
  dateOfBirth: string | null
  contactNumber: string | null
  address: string | null
  intendedGradeLevelId: string | null
}

export interface RegisteredUser {
  id: string
  email: string
  emailVerificationRequired: boolean
}

function emailVerificationRequired(): boolean {
  return process.env.EMAIL_VERIFICATION_REQUIRED === 'true'
}

export async function registerStudentAccount(
  input: RegisterInput,
  meta: { actorUserId: string | null }
): Promise<RegisteredUser> {
  const db = useDb()
  const passwordHash = await hashPassword(input.password)
  const requireVerification = emailVerificationRequired()
  const status: 'pending_verification' | 'active' = requireVerification ? 'pending_verification' : 'active'
  const emailVerifiedAt = requireVerification ? null : new Date()

  return await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(schema.users)
      .values({
        email: input.email.trim().toLowerCase(),
        passwordHash,
        firstName: input.firstName,
        middleName: input.middleName ?? null,
        lastName: input.lastName,
        status,
        emailVerifiedAt,
      })
      .returning()
    const user = inserted[0]
    if (!user) throw new Error('Failed to create user')

    const [studentRole] = await tx
      .select({ id: schema.roles.id })
      .from(schema.roles)
      .where(eq(schema.roles.key, 'student'))

    if (studentRole) {
      await tx.insert(schema.userRoles).values({
        userId: user.id,
        roleId: studentRole.id,
        assignedBy: meta.actorUserId,
      })
    }

    await tx.insert(schema.studentProfiles).values({
      userId: user.id,
      studentNumber: null,
      dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
      contactNumber: input.contactNumber,
      address: input.address,
    })

    if (input.intendedGradeLevelId) {
      const [currentYear] = await tx
        .select({ id: schema.academicYears.id })
        .from(schema.academicYears)
        .where(eq(schema.academicYears.isCurrent, true))

      if (currentYear) {
        const insertedApp = await tx
          .insert(schema.registrationApplications)
          .values({
            userId: user.id,
            academicYearId: currentYear.id,
            intendedGradeLevelId: input.intendedGradeLevelId,
            status: 'submitted',
            submittedAt: new Date(),
          })
          .returning()
        const app = insertedApp[0]
        if (!app) throw new Error('Failed to create registration application')

        await tx.insert(schema.registrationStatusHistory).values({
          applicationId: app.id,
          fromStatus: null,
          toStatus: 'submitted',
          actorUserId: user.id,
          note: 'Application submitted with registration',
        })
      }
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId: user.id,
      action: 'user.register',
      resourceType: 'user',
      resourceId: user.id,
      metadata: { email: user.email },
    })

    if (requireVerification) {
      await sendEmailVerification({ id: user.id, email: user.email, firstName: user.firstName }, tx)
    }

    return {
      id: user.id,
      email: user.email,
      emailVerificationRequired: requireVerification,
    }
  })
}

export async function authenticateUser(email: string, password: string): Promise<{ id: string; status: string; emailVerifiedAt: Date | null } | null> {
  const db = useDb()
  const normalized = email.trim().toLowerCase()
  const [user] = await db
    .select()
    .from(schema.users)
    .where(and(eq(schema.users.email, normalized), sql`${schema.users.deletedAt} IS NULL`))
  if (!user) return null
  const ok = await verifyPassword(password, user.passwordHash)
  if (!ok) return null
  await db
    .update(schema.users)
    .set({ lastLoginAt: new Date() })
    .where(eq(schema.users.id, user.id))
  return { id: user.id, status: user.status, emailVerifiedAt: user.emailVerifiedAt }
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string, exceptSessionId?: string): Promise<void> {
  const db = useDb()
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId))
  if (!user) throw new Error('User not found')
  const ok = await verifyPassword(currentPassword, user.passwordHash)
  if (!ok) throw new Error('Current password is incorrect')
  const newHash = await hashPassword(newPassword)
  await db.update(schema.users).set({ passwordHash: newHash, updatedAt: new Date() }).where(eq(schema.users.id, userId))
  await revokeUserSessions(userId, exceptSessionId)
  await db.insert(schema.auditLogs).values({
    actorUserId: userId,
    action: 'password.changed',
    resourceType: 'user',
    resourceId: userId,
  })
}

export async function requestPasswordReset(email: string): Promise<void> {
  const db = useDb()
  const [user] = await db
    .select()
    .from(schema.users)
    .where(and(eq(schema.users.email, email.trim().toLowerCase()), sql`${schema.users.deletedAt} IS NULL`))
  if (!user) return
  await sendPasswordReset({ id: user.id, email: user.email, firstName: user.firstName })
  await db.insert(schema.auditLogs).values({
    actorUserId: user.id,
    action: 'password.reset_requested',
    resourceType: 'user',
    resourceId: user.id,
  })
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const db = useDb()
  const result = await consumeToken(token, 'password_reset')
  if (!result) throw new Error('Invalid or expired token')
  const newHash = await hashPassword(newPassword)
  await db.update(schema.users).set({ passwordHash: newHash, updatedAt: new Date() }).where(eq(schema.users.id, result.userId))
  await markTokenUsed(token, 'password_reset')
  await revokeUserSessions(result.userId)
  await db.insert(schema.auditLogs).values({
    actorUserId: result.userId,
    action: 'password.reset_completed',
    resourceType: 'user',
    resourceId: result.userId,
  })
}

export async function verifyEmail(token: string): Promise<void> {
  const db = useDb()
  const result = await consumeToken(token, 'email_verification')
  if (!result) throw new Error('Invalid or expired token')
  await db
    .update(schema.users)
    .set({ status: 'active', emailVerifiedAt: new Date(), updatedAt: new Date() })
    .where(eq(schema.users.id, result.userId))
  await markTokenUsed(token, 'email_verification')
  await db.insert(schema.auditLogs).values({
    actorUserId: result.userId,
    action: 'email.verified',
    resourceType: 'user',
    resourceId: result.userId,
  })
}
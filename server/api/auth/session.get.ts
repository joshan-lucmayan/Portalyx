import { defineEventHandler } from 'h3'
import { useDb } from '../../db'
import * as schema from '../../db/schema'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth) return { user: null }

  const db = useDb()
  const [student] = await db
    .select({
      studentNumber: schema.studentProfiles.studentNumber,
      applicationStatus: schema.registrationApplications.status,
    })
    .from(schema.studentProfiles)
    .leftJoin(schema.registrationApplications, eq(schema.registrationApplications.userId, schema.studentProfiles.userId))
    .where(eq(schema.studentProfiles.userId, auth.user.id))
    .limit(1)

  return {
    user: {
      id: auth.user.id,
      email: auth.user.email,
      firstName: auth.user.firstName,
      middleName: auth.user.middleName,
      lastName: auth.user.lastName,
      fullName: auth.user.fullName,
      status: auth.user.status,
      roles: auth.user.roles,
      emailVerified: auth.user.emailVerified,
      createdAt: auth.user.createdAt,
      studentNumber: student?.studentNumber ?? null,
    },
  }
})
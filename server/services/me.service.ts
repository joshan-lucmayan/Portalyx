import { useDb } from '../db'
import * as schema from '../db/schema'
import { eq } from 'drizzle-orm'
import { requireAuth } from '../utils/authorization'
import type { H3Event } from 'h3'

export interface MeOverview {
  user: {
    id: string
    email: string
    fullName: string
    firstName: string
    lastName: string
    middleName: string | null
    status: string
    emailVerified: boolean
    roles: string[]
    createdAt: string
  }
  profile: {
    type: 'student' | 'teacher' | 'none'
    studentNumber: string | null
    dateOfBirth: string | null
    contactNumber: string | null
    address: string | null
  }
  application: {
    id: string
    status: string
    intendedGradeLevelId: string | null
    intendedGradeLevelName: string | null
    academicYearName: string | null
    submittedAt: string | null
    reviewedAt: string | null
    reviewNote: string | null
  } | null
}

export async function getMeOverview(event: H3Event): Promise<MeOverview> {
  const auth = requireAuth(event)
  const db = useDb()

  const [profile] = await db
    .select()
    .from(schema.studentProfiles)
    .where(eq(schema.studentProfiles.userId, auth.user.id))

  let application: MeOverview['application'] = null
  if (profile) {
    const [app] = await db
      .select({
        id: schema.registrationApplications.id,
        status: schema.registrationApplications.status,
        intendedGradeLevelId: schema.registrationApplications.intendedGradeLevelId,
        submittedAt: schema.registrationApplications.submittedAt,
        reviewedAt: schema.registrationApplications.reviewedAt,
        reviewNote: schema.registrationApplications.reviewNote,
        academicYearName: schema.academicYears.name,
        intendedGradeLevelName: schema.gradeLevels.name,
      })
      .from(schema.registrationApplications)
      .leftJoin(schema.academicYears, eq(schema.academicYears.id, schema.registrationApplications.academicYearId))
      .leftJoin(schema.gradeLevels, eq(schema.gradeLevels.id, schema.registrationApplications.intendedGradeLevelId))
      .where(eq(schema.registrationApplications.userId, auth.user.id))
      .orderBy(schema.registrationApplications.createdAt)
      .limit(1)

    if (app) {
      application = {
        id: app.id,
        status: app.status,
        intendedGradeLevelId: app.intendedGradeLevelId,
        intendedGradeLevelName: app.intendedGradeLevelName,
        academicYearName: app.academicYearName,
        submittedAt: app.submittedAt ? app.submittedAt.toISOString() : null,
        reviewedAt: app.reviewedAt ? app.reviewedAt.toISOString() : null,
        reviewNote: app.reviewNote,
      }
    }
  }

  return {
    user: {
      id: auth.user.id,
      email: auth.user.email,
      fullName: auth.user.fullName,
      firstName: auth.user.firstName,
      lastName: auth.user.lastName,
      middleName: auth.user.middleName,
      status: auth.user.status,
      emailVerified: auth.user.emailVerified,
      roles: auth.user.roles,
      createdAt: auth.user.createdAt,
    },
    profile: {
      type: profile ? 'student' : 'none',
      studentNumber: profile?.studentNumber ?? null,
      dateOfBirth: profile?.dateOfBirth ? profile.dateOfBirth.toISOString() : null,
      contactNumber: profile?.contactNumber ?? null,
      address: profile?.address ?? null,
    },
    application,
  }
}
import { z } from 'zod'

const uuid = z.string().uuid()

export const enrollmentCreateSchema = z.object({
  applicationId: uuid.optional().nullable(),
  studentUserId: uuid.optional().nullable(),
  academicYearId: uuid,
  gradeLevelId: uuid,
  sectionId: uuid.optional().nullable(),
  note: z.string().trim().max(2000).optional().nullable(),
}).refine((d) => d.applicationId || d.studentUserId, {
  message: 'Provide either an application ID or a student user ID.',
  path: ['applicationId'],
})

export const enrollmentTransitionSchema = z.object({
  toStatus: z.enum(['under_review', 'approved', 'enrolled', 'rejected', 'cancelled', 'completed']),
  note: z.string().trim().max(2000).optional().nullable(),
  sectionId: uuid.optional().nullable(),
})

export type EnrollmentCreate = z.infer<typeof enrollmentCreateSchema>
export type EnrollmentTransition = z.infer<typeof enrollmentTransitionSchema>
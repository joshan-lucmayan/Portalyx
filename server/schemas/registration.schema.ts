import { z } from 'zod'

const uuid = z.string().uuid()
const optionalText = (max: number) => z.string().trim().max(max).optional().nullable()

export const applicationCreateSchema = z.object({
  academicYearId: uuid,
  intendedGradeLevelId: uuid.nullable().optional(),
  profile: z
    .object({
      dateOfBirth: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please provide a valid date')
        .optional()
        .nullable(),
      contactNumber: optionalText(30),
      address: optionalText(500),
    })
    .optional(),
})

export const applicationTransitionSchema = z.object({
  toStatus: z.enum(['under_review', 'needs_information', 'approved', 'rejected', 'withdrawn']),
  note: z.string().trim().max(2000).optional().nullable(),
  assignedStudentNumber: z.string().trim().max(20).optional().nullable(),
  intendedGradeLevelId: uuid.nullable().optional(),
})

export type ApplicationCreate = z.infer<typeof applicationCreateSchema>
export type ApplicationTransition = z.infer<typeof applicationTransitionSchema>
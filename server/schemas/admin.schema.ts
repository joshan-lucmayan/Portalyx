import { z } from 'zod'
import { userStatusEnum } from '../db/schema/enums'

export const userStatusSchema = z.enum(userStatusEnum.enumValues)

export const userUpdateSchema = z.object({
  firstName: z.string().trim().min(1).max(100).optional(),
  middleName: z.string().trim().max(100).optional().nullable(),
  lastName: z.string().trim().min(1).max(100).optional(),
  status: userStatusSchema.optional(),
  roles: z.array(z.enum(['student', 'teacher', 'registrar', 'admin'] as const)).optional(),
})

export type UserUpdate = z.infer<typeof userUpdateSchema>
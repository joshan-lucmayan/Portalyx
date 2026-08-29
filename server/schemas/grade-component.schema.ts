import { z } from 'zod'

export const gradeComponentCreateSchema = z.object({
  code: z.string().trim().min(1).max(20),
  name: z.string().trim().min(1).max(100),
  defaultWeight: z.number().min(0).max(100),
  sortOrder: z.number().int().min(0).max(99).optional().default(0),
  isActive: z.boolean().optional().default(true),
})

export const gradeComponentUpdateSchema = z.object({
  code: z.string().trim().min(1).max(20).optional(),
  name: z.string().trim().min(1).max(100).optional(),
  defaultWeight: z.number().min(0).max(100).optional(),
  sortOrder: z.number().int().min(0).max(99).optional(),
  isActive: z.boolean().optional(),
})

export type GradeComponentCreate = z.infer<typeof gradeComponentCreateSchema>
export type GradeComponentUpdate = z.infer<typeof gradeComponentUpdateSchema>
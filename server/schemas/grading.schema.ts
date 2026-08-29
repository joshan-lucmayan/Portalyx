import { z } from 'zod'

const uuid = z.string().uuid()

export const sheetCreateSchema = z.object({
  assignmentId: uuid,
  gradingPeriodId: uuid,
})

export const sheetTransitionSchema = z.object({
  toStatus: z.enum(['submitted', 'reviewed', 'finalized', 'locked', 'draft']),
  note: z.string().trim().max(2000).optional().nullable(),
})

export const scoreSchema = z.number().min(0).max(100)

export const sheetEntryInputSchema = z.object({
  enrollmentId: uuid,
  scores: z.record(z.string(), scoreSchema),
  remarks: z.string().trim().max(2000).optional().nullable(),
})

export const sheetEntriesUpdateSchema = z.object({
  entries: z.array(sheetEntryInputSchema).min(1).max(500),
})

export type SheetCreate = z.infer<typeof sheetCreateSchema>
export type SheetTransition = z.infer<typeof sheetTransitionSchema>
export type SheetEntryInput = z.infer<typeof sheetEntryInputSchema>
export type SheetEntriesUpdate = z.infer<typeof sheetEntriesUpdateSchema>
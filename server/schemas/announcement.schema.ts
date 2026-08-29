import { z } from 'zod'

export const AUDIENCE_KEYS = ['all', 'student', 'teacher', 'registrar', 'admin'] as const

export const announcementCreateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  body: z.string().trim().min(1, 'Body is required').max(10000),
  audience: z.array(z.enum(AUDIENCE_KEYS)).min(1).default(['all']),
  pinned: z.boolean().optional().default(false),
  publishNow: z.boolean().optional().default(false),
  expiresAt: z.string().datetime({ offset: true }).optional().nullable(),
})

export const announcementUpdateSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  body: z.string().trim().min(1).max(10000).optional(),
  audience: z.array(z.enum(AUDIENCE_KEYS)).min(1).optional(),
  pinned: z.boolean().optional(),
  expiresAt: z.string().datetime({ offset: true }).optional().nullable(),
})

export const announcementTransitionSchema = z.object({
  toStatus: z.enum(['draft', 'published', 'archived']),
})

export type AnnouncementCreate = z.infer<typeof announcementCreateSchema>
export type AnnouncementUpdate = z.infer<typeof announcementUpdateSchema>
export type AnnouncementTransition = z.infer<typeof announcementTransitionSchema>
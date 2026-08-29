import { z } from 'zod'

const dateOnlyRegex = /^\d{4}-\d{2}-\d{2}$/
const dateOnly = z.string().regex(dateOnlyRegex, 'Please use YYYY-MM-DD')
const uuid = z.string().uuid()

export const academicYearCreateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(20),
  startDate: dateOnly,
  endDate: dateOnly,
  setCurrent: z.boolean().optional().default(false),
}).refine((d) => new Date(d.startDate) < new Date(d.endDate), {
  message: 'End date must be after start date',
  path: ['endDate'],
})

export const academicYearUpdateSchema = z.object({
  name: z.string().trim().min(1).max(20).optional(),
  startDate: dateOnly.optional(),
  endDate: dateOnly.optional(),
  isCurrent: z.boolean().optional(),
}).refine((d) => {
  if (d.startDate && d.endDate) return new Date(d.startDate) < new Date(d.endDate)
  return true
}, { message: 'End date must be after start date', path: ['endDate'] })

export const setCurrentAcademicYearSchema = z.object({
  isCurrent: z.literal(true),
})

export const gradingPeriodCreateSchema = z.object({
  academicYearId: uuid,
  name: z.string().trim().min(1).max(50),
  sortOrder: z.number().int().min(0).max(99).default(0),
  startDate: dateOnly,
  endDate: dateOnly,
  setCurrent: z.boolean().optional().default(false),
}).refine((d) => new Date(d.startDate) < new Date(d.endDate), {
  message: 'End date must be after start date',
  path: ['endDate'],
})

export const gradingPeriodUpdateSchema = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  sortOrder: z.number().int().min(0).max(99).optional(),
  startDate: dateOnly.optional(),
  endDate: dateOnly.optional(),
  isCurrent: z.boolean().optional(),
}).refine((d) => {
  if (d.startDate && d.endDate) return new Date(d.startDate) < new Date(d.endDate)
  return true
}, { message: 'End date must be after start date', path: ['endDate'] })

export const gradeLevelCreateSchema = z.object({
  name: z.string().trim().min(1).max(50),
  sortOrder: z.number().int().min(0).max(99).default(0),
})

export const gradeLevelUpdateSchema = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  sortOrder: z.number().int().min(0).max(99).optional(),
})

export const programCreateSchema = z.object({
  code: z.string().trim().min(1).max(20),
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().max(1000).optional().nullable(),
})

export const programUpdateSchema = z.object({
  code: z.string().trim().min(1).max(20).optional(),
  name: z.string().trim().min(1).max(150).optional(),
  description: z.string().trim().max(1000).optional().nullable(),
})

export const sectionCreateSchema = z.object({
  academicYearId: uuid,
  gradeLevelId: uuid,
  name: z.string().trim().min(1).max(50),
  capacity: z.number().int().min(1).max(500).default(40),
  adviserUserId: uuid.nullable().optional(),
})

export const sectionUpdateSchema = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  capacity: z.number().int().min(1).max(500).optional(),
  adviserUserId: uuid.nullable().optional(),
})

export const subjectCreateSchema = z.object({
  code: z.string().trim().min(1).max(20),
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().max(1000).optional().nullable(),
  gradeLevelId: uuid.nullable().optional(),
  isActive: z.boolean().optional().default(true),
})

export const subjectUpdateSchema = z.object({
  code: z.string().trim().min(1).max(20).optional(),
  name: z.string().trim().min(1).max(150).optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  gradeLevelId: uuid.nullable().optional(),
  isActive: z.boolean().optional(),
})

export const teacherAssignmentCreateSchema = z.object({
  teacherUserId: uuid,
  subjectId: uuid,
  sectionId: uuid,
  academicYearId: uuid,
  isActive: z.boolean().optional().default(true),
})

export const teacherAssignmentUpdateSchema = z.object({
  isActive: z.boolean().optional(),
})

export type AcademicYearCreate = z.infer<typeof academicYearCreateSchema>
export type AcademicYearUpdate = z.infer<typeof academicYearUpdateSchema>
export type GradingPeriodCreate = z.infer<typeof gradingPeriodCreateSchema>
export type GradingPeriodUpdate = z.infer<typeof gradingPeriodUpdateSchema>
export type GradeLevelCreate = z.infer<typeof gradeLevelCreateSchema>
export type GradeLevelUpdate = z.infer<typeof gradeLevelUpdateSchema>
export type ProgramCreate = z.infer<typeof programCreateSchema>
export type ProgramUpdate = z.infer<typeof programUpdateSchema>
export type SectionCreate = z.infer<typeof sectionCreateSchema>
export type SectionUpdate = z.infer<typeof sectionUpdateSchema>
export type SubjectCreate = z.infer<typeof subjectCreateSchema>
export type SubjectUpdate = z.infer<typeof subjectUpdateSchema>
export type TeacherAssignmentCreate = z.infer<typeof teacherAssignmentCreateSchema>
export type TeacherAssignmentUpdate = z.infer<typeof teacherAssignmentUpdateSchema>
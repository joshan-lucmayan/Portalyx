import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  boolean,
  numeric,
  integer,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { users } from './users'
import { gradingPeriods, teacherAssignments } from './academic'
import { enrollments } from './enrollment'
import { gradeSheetStatusEnum } from './enums'

export const gradeComponents = pgTable(
  'grade_components',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: varchar('code', { length: 20 }).notNull().unique(),
    name: varchar('name', { length: 100 }).notNull(),
    defaultWeight: numeric('default_weight', { precision: 5, scale: 2 }).notNull().default('0.00'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('grade_components_sort_order_idx').on(t.sortOrder)],
)

export const gradeSheets = pgTable(
  'grade_sheets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    teacherAssignmentId: uuid('teacher_assignment_id')
      .notNull()
      .references(() => teacherAssignments.id, { onDelete: 'cascade' }),
    gradingPeriodId: uuid('grading_period_id')
      .notNull()
      .references(() => gradingPeriods.id, { onDelete: 'cascade' }),
    status: gradeSheetStatusEnum('status').notNull().default('draft'),
    submittedBy: uuid('submitted_by').references(() => users.id, { onDelete: 'set null' }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    finalizedBy: uuid('finalized_by').references(() => users.id, { onDelete: 'set null' }),
    finalizedAt: timestamp('finalized_at', { withTimezone: true }),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('grade_sheets_assignment_period_unique').on(
      t.teacherAssignmentId,
      t.gradingPeriodId,
    ),
  ],
)

export const gradeEntries = pgTable(
  'grade_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gradeSheetId: uuid('grade_sheet_id')
      .notNull()
      .references(() => gradeSheets.id, { onDelete: 'cascade' }),
    enrollmentId: uuid('enrollment_id')
      .notNull()
      .references(() => enrollments.id, { onDelete: 'cascade' }),
    componentScores: jsonb('component_scores').notNull().default(sql`'{}'`),
    finalScore: numeric('final_score', { precision: 5, scale: 2 }),
    remark: varchar('remark', { length: 10 }),
    remarks: text('remarks'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('grade_entries_sheet_enrollment_unique').on(
      t.gradeSheetId,
      t.enrollmentId,
    ),
  ],
)
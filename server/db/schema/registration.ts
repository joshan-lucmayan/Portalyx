import {
  pgTable,
  uuid,
  text,
  timestamp,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { users } from './users'
import { academicYears, gradeLevels } from './academic'
import { registrationStatusEnum } from './enums'

export const registrationApplications = pgTable(
  'registration_applications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    academicYearId: uuid('academic_year_id')
      .notNull()
      .references(() => academicYears.id, { onDelete: 'restrict' }),
    intendedGradeLevelId: uuid('intended_grade_level_id').references(() => gradeLevels.id, {
      onDelete: 'set null',
    }),
    status: registrationStatusEnum('status').notNull().default('draft'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    reviewedByUserId: uuid('reviewed_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    reviewNote: text('review_note'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('registration_applications_user_idx').on(t.userId),
    uniqueIndex('registration_applications_one_open_per_user_year')
      .on(t.userId, t.academicYearId)
      .where(sql`status NOT IN ('rejected','withdrawn')`),
  ],
)

export const registrationStatusHistory = pgTable(
  'registration_status_history',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => registrationApplications.id, { onDelete: 'cascade' }),
    fromStatus: registrationStatusEnum('from_status'),
    toStatus: registrationStatusEnum('to_status').notNull(),
    actorUserId: uuid('actor_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('registration_status_history_application_idx').on(t.applicationId)],
)
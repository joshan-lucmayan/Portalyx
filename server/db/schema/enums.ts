import { pgEnum } from 'drizzle-orm/pg-core'

export const userStatusEnum = pgEnum('user_status', [
  'pending_verification',
  'active',
  'suspended',
  'deactivated',
])

export const registrationStatusEnum = pgEnum('registration_status', [
  'draft',
  'submitted',
  'under_review',
  'needs_information',
  'approved',
  'rejected',
  'withdrawn',
])

export const enrollmentStatusEnum = pgEnum('enrollment_status', [
  'pending',
  'under_review',
  'approved',
  'enrolled',
  'rejected',
  'cancelled',
  'completed',
])

export const gradeSheetStatusEnum = pgEnum('grade_sheet_status', [
  'draft',
  'submitted',
  'reviewed',
  'finalized',
  'locked',
])

export const announcementStatusEnum = pgEnum('announcement_status', [
  'draft',
  'published',
  'archived',
])

export const authTokenTypeEnum = pgEnum('auth_token_type', [
  'password_reset',
  'email_verification',
])
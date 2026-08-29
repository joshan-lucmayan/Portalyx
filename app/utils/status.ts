import type { RoleKey } from '#shared/types/auth'

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'accent' | 'primary'

const STATUS_MAP: Record<string, { tone: StatusTone; label: string }> = {
  draft: { tone: 'neutral', label: 'Draft' },
  submitted: { tone: 'info', label: 'Submitted' },
  under_review: { tone: 'warning', label: 'Under Review' },
  needs_information: { tone: 'warning', label: 'Needs Information' },
  approved: { tone: 'success', label: 'Approved' },
  rejected: { tone: 'danger', label: 'Rejected' },
  withdrawn: { tone: 'neutral', label: 'Withdrawn' },
  pending: { tone: 'info', label: 'Pending' },
  enrolled: { tone: 'success', label: 'Enrolled' },
  cancelled: { tone: 'neutral', label: 'Cancelled' },
  completed: { tone: 'success', label: 'Completed' },
  finalized: { tone: 'success', label: 'Finalized' },
  locked: { tone: 'primary', label: 'Locked' },
  reviewed: { tone: 'info', label: 'Reviewed' },
  published: { tone: 'success', label: 'Published' },
  archived: { tone: 'neutral', label: 'Archived' },
  active: { tone: 'success', label: 'Active' },
  pending_verification: { tone: 'warning', label: 'Pending Verification' },
  suspended: { tone: 'danger', label: 'Suspended' },
  deactivated: { tone: 'danger', label: 'Deactivated' },
}

export function statusMeta(status: string | null | undefined): { tone: StatusTone; label: string } {
  if (!status) return { tone: 'neutral', label: '—' }
  return STATUS_MAP[status] ?? { tone: 'neutral', label: status }
}

export const ROLE_LABELS: Record<RoleKey, string> = {
  student: 'Student',
  teacher: 'Teacher',
  registrar: 'Registrar',
  admin: 'Administrator',
}

export function roleLabel(role: RoleKey): string {
  return ROLE_LABELS[role] ?? role
}
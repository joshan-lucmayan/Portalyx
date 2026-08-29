import { useDb } from '../../db'
import * as schema from '../../db/schema'

export interface AuditEntry {
  actorUserId: string | null
  action: string
  resourceType?: string
  resourceId?: string
  metadata?: Record<string, unknown>
  ip?: string
}

export async function recordAudit(entry: AuditEntry): Promise<void> {
  const db = useDb()
  await db.insert(schema.auditLogs).values({
    actorUserId: entry.actorUserId,
    action: entry.action,
    resourceType: entry.resourceType,
    resourceId: entry.resourceId,
    metadata: entry.metadata as never,
    ip: entry.ip,
  })
}
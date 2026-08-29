import { defineEventHandler, getQuery } from 'h3'
import { requireRoles } from '../../utils/authorization'
import { listAuditLogs } from '../../services/admin.service'

export default defineEventHandler(async (event) => {
  requireRoles(event, ['admin'])
  const q = getQuery(event)
  const rawLimit = typeof q.limit === 'string' ? Number.parseInt(q.limit, 10) : undefined
  const limit = rawLimit !== undefined && Number.isFinite(rawLimit)
    ? Math.min(Math.max(rawLimit, 1), 500)
    : undefined
  return await listAuditLogs({
    action: typeof q.action === 'string' ? q.action : undefined,
    resourceType: typeof q.resourceType === 'string' ? q.resourceType : undefined,
    search: typeof q.search === 'string' ? q.search : undefined,
    limit,
  })
})

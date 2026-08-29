import { defineEventHandler, getQuery } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { listUsers } from '../../../services/admin.service'

export default defineEventHandler(async (event) => {
  requireRoles(event, ['admin'])
  const q = getQuery(event)
  return await listUsers({
    search: typeof q.search === 'string' ? q.search : undefined,
    role: typeof q.role === 'string' ? q.role : undefined,
    status: typeof q.status === 'string' ? q.status : undefined,
  })
})

import { defineEventHandler, getQuery } from 'h3'
import { requireRoles } from '../../utils/authorization'
import { listApplicationsForRegistrar } from '../../services/registration.service'

export default defineEventHandler(async (event) => {
  requireRoles(event, ['admin', 'registrar'])
  const q = getQuery(event)
  return await listApplicationsForRegistrar({
    status: typeof q.status === 'string' ? (q.status as never) : undefined,
    academicYearId: typeof q.academicYearId === 'string' ? q.academicYearId : undefined,
    gradeLevelId: typeof q.gradeLevelId === 'string' ? q.gradeLevelId : undefined,
    search: typeof q.search === 'string' ? q.search : undefined,
  })
})
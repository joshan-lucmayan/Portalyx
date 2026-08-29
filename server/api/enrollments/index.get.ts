import { defineEventHandler, getQuery } from 'h3'
import { requireRoles } from '../../utils/authorization'
import { listEnrollments } from '../../services/enrollment.service'

export default defineEventHandler(async (event) => {
  requireRoles(event, ['admin', 'registrar', 'teacher'])
  const q = getQuery(event)
  return await listEnrollments({
    status: typeof q.status === 'string' ? (q.status as never) : undefined,
    academicYearId: typeof q.academicYearId === 'string' ? q.academicYearId : undefined,
    gradeLevelId: typeof q.gradeLevelId === 'string' ? q.gradeLevelId : undefined,
    sectionId: typeof q.sectionId === 'string' ? q.sectionId : undefined,
    search: typeof q.search === 'string' ? q.search : undefined,
  })
})

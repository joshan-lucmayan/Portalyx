import { defineEventHandler, getQuery } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { listSubjects } from '../../../services/academic.service'

export default defineEventHandler(async (event) => {
  requireRoles(event, ['admin', 'registrar', 'teacher'])
  const q = getQuery(event)
  const gradeLevelId = typeof q.gradeLevelId === 'string' ? q.gradeLevelId : undefined
  const isActive = typeof q.isActive === 'string' ? q.isActive === 'true' : undefined
  return await listSubjects({ gradeLevelId, isActive })
})
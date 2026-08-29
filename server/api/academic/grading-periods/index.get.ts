import { defineEventHandler, getQuery } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { listGradingPeriods } from '../../../services/academic.service'

export default defineEventHandler(async (event) => {
  requireRoles(event, ['admin', 'registrar', 'teacher'])
  const q = getQuery(event)
  const yearId = typeof q.academicYearId === 'string' ? q.academicYearId : undefined
  return await listGradingPeriods(yearId)
})
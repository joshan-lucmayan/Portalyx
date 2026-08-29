import { defineEventHandler, getQuery } from 'h3'
import { requireAuth } from '../../utils/authorization'
import { listGradeComponents } from '../../services/grading.service'

export default defineEventHandler(async (event) => {
  requireAuth(event)
  const q = getQuery(event)
  const activeOnly = q.activeOnly !== 'false'
  return await listGradeComponents(activeOnly)
})

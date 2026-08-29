import { defineEventHandler } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { parseJsonBody } from '../../../utils/http'
import { gradingPeriodCreateSchema } from '../../../schemas/academic.schema'
import { createGradingPeriod } from '../../../services/academic.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin'])
  const data = await parseJsonBody(event, gradingPeriodCreateSchema)
  return await createGradingPeriod(auth.user.id, data)
})
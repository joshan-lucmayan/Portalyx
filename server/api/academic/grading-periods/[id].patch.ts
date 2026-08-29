import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { parseJsonBody } from '../../../utils/http'
import { gradingPeriodUpdateSchema } from '../../../schemas/academic.schema'
import { updateGradingPeriod } from '../../../services/academic.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin'])
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const data = await parseJsonBody(event, gradingPeriodUpdateSchema)
  return await updateGradingPeriod(auth.user.id, id, data)
})
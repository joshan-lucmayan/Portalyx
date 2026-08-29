import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireAuth } from '../../../utils/authorization'
import { parseJsonBody } from '../../../utils/http'
import { applicationTransitionSchema } from '../../../schemas/registration.schema'
import { transitionApplication } from '../../../services/registration.service'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const data = await parseJsonBody(event, applicationTransitionSchema)
  return await transitionApplication(auth.user.id, auth.user.roles, id, data)
})
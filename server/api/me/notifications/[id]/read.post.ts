import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireAuth } from '../../../../utils/authorization'
import { markNotificationRead } from '../../../../services/notification.service'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  return await markNotificationRead(auth.user.id, id)
})

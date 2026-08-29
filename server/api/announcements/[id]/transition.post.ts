import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { parseJsonBody } from '../../../utils/http'
import { announcementTransitionSchema } from '../../../schemas/announcement.schema'
import { transitionAnnouncement } from '../../../services/announcement.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin'])
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const data = await parseJsonBody(event, announcementTransitionSchema)
  return await transitionAnnouncement(auth.user.id, id, data.toStatus)
})

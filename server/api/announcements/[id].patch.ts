import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireRoles } from '../../utils/authorization'
import { parseJsonBody } from '../../utils/http'
import { announcementUpdateSchema } from '../../schemas/announcement.schema'
import { updateAnnouncement } from '../../services/announcement.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin'])
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const data = await parseJsonBody(event, announcementUpdateSchema)
  return await updateAnnouncement(auth.user.id, id, {
    title: data.title,
    body: data.body,
    audience: data.audience,
    pinned: data.pinned,
    expiresAt: data.expiresAt,
  })
})

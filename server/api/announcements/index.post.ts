import { defineEventHandler } from 'h3'
import { requireRoles } from '../../utils/authorization'
import { parseJsonBody } from '../../utils/http'
import { announcementCreateSchema } from '../../schemas/announcement.schema'
import { createAnnouncement } from '../../services/announcement.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin'])
  const data = await parseJsonBody(event, announcementCreateSchema)
  return await createAnnouncement(auth.user.id, {
    title: data.title,
    body: data.body,
    audience: data.audience,
    pinned: data.pinned ?? false,
    publishNow: data.publishNow ?? false,
    expiresAt: data.expiresAt ?? null,
  })
})

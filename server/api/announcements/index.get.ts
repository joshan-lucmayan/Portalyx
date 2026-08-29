import { defineEventHandler, getQuery } from 'h3'
import { requireAuth } from '../../utils/authorization'
import { listAnnouncements, listPublishedAnnouncementsForRoles } from '../../services/announcement.service'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  const q = getQuery(event)
  const isStaff = auth.user.roles.includes('admin') || auth.user.roles.includes('registrar')
  const status = typeof q.status === 'string' ? (q.status as never) : undefined
  if (isStaff && status) {
    return await listAnnouncements({ status })
  }
  if (isStaff) {
    return await listAnnouncements({ status: 'all' })
  }
  return await listPublishedAnnouncementsForRoles(auth.user.roles)
})

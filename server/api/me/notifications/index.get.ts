import { defineEventHandler, getQuery } from 'h3'
import { requireAuth } from '../../../utils/authorization'
import { countUnread, listNotifications } from '../../../services/notification.service'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  const q = getQuery(event)
  if (q.unreadCount === 'true') {
    return { count: await countUnread(auth.user.id) }
  }
  return await listNotifications(auth.user.id, { unreadOnly: q.unreadOnly === 'true' })
})

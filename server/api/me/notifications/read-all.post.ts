import { defineEventHandler } from 'h3'
import { requireAuth } from '../../../utils/authorization'
import { markAllNotificationsRead } from '../../../services/notification.service'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  await markAllNotificationsRead(auth.user.id)
  return { ok: true }
})

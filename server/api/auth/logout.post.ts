import { defineEventHandler } from 'h3'
import { clearSessionCookie, destroySession, readSessionCookie, resolveSession } from '../../services/auth/session.service'
import { getClientIp } from '../../utils/rate-limit'
import { recordAudit } from '../../services/audit/audit.service'

export default defineEventHandler(async (event) => {
  const token = readSessionCookie(event)
  if (token) {
    const session = await resolveSession(token)
    if (session) {
      await recordAudit({ actorUserId: session.user.id, action: 'user.logout', resourceType: 'user', resourceId: session.user.id, ip: getClientIp(event) })
    }
    await destroySession(token)
  }
  clearSessionCookie(event)
  return { ok: true }
})
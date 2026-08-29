import { defineEventHandler } from 'h3'
import { readSessionCookie, resolveSession, setSessionCookie } from '../services/auth/session.service'

export default defineEventHandler(async (event) => {
  event.context.auth = null
  const token = readSessionCookie(event)
  if (!token) return
  const session = await resolveSession(token)
  if (session) {
    event.context.auth = {
      user: session.user,
      roles: session.roles,
      sessionId: session.id,
    }
    setSessionCookie(event, token)
  }
})
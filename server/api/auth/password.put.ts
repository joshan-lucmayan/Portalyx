import { defineEventHandler, createError } from 'h3'
import { requireAuth } from '../../utils/authorization'
import { parseJsonBody, badRequest } from '../../utils/http'
import { changePasswordSchema } from '../../schemas/auth.schema'
import { changePassword } from '../../services/auth/account.service'
import { checkRateLimit } from '../../utils/rate-limit'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  const limit = checkRateLimit({ key: `pwchange:${auth.user.id}`, limit: 5, windowMs: 60 * 60 * 1000 })
  if (!limit.allowed) {
    throw createError({ statusCode: 429, statusMessage: 'Too many requests. Please try again later.' })
  }
  const data = await parseJsonBody(event, changePasswordSchema)
  try {
    await changePassword(auth.user.id, data.currentPassword, data.newPassword, auth.sessionId)
  } catch (err: unknown) {
    if ((err as { message?: string })?.message === 'Current password is incorrect') {
      badRequest('Current password is incorrect', { fieldErrors: { currentPassword: 'Current password is incorrect' } })
    }
    throw err
  }
  return { ok: true }
})
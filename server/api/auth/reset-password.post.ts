import { defineEventHandler, createError } from 'h3'
import { parseJsonBody } from '../../utils/http'
import { resetPasswordSchema } from '../../schemas/auth.schema'
import { resetPassword } from '../../services/auth/account.service'
import { checkRateLimit, getClientIp } from '../../utils/rate-limit'

export default defineEventHandler(async (event) => {
  const ip = getClientIp(event)
  const limit = checkRateLimit({ key: `reset:${ip}`, limit: 5, windowMs: 60 * 60 * 1000 })
  if (!limit.allowed) {
    throw createError({ statusCode: 429, statusMessage: 'Too many requests. Please try again later.' })
  }
  const data = await parseJsonBody(event, resetPasswordSchema)
  try {
    await resetPassword(data.token, data.password)
  } catch (err: unknown) {
    if ((err as { message?: string })?.message === 'Invalid or expired token') {
      throw createError({ statusCode: 400, statusMessage: 'This reset link is invalid or has expired.' })
    }
    throw err
  }
  return { ok: true }
})
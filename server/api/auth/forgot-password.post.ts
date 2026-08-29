import { defineEventHandler, createError } from 'h3'
import { parseJsonBody } from '../../utils/http'
import { forgotPasswordSchema } from '../../schemas/auth.schema'
import { requestPasswordReset } from '../../services/auth/account.service'
import { checkRateLimit, getClientIp } from '../../utils/rate-limit'

export default defineEventHandler(async (event) => {
  const ip = getClientIp(event)
  const limit = checkRateLimit({ key: `forgot:${ip}`, limit: 5, windowMs: 60 * 60 * 1000 })
  if (!limit.allowed) {
    throw createError({ statusCode: 429, statusMessage: 'Too many requests. Please try again later.' })
  }
  const data = await parseJsonBody(event, forgotPasswordSchema)
  await requestPasswordReset(data.email)
  return { ok: true }
})
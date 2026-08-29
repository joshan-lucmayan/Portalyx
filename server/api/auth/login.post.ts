import { defineEventHandler, createError } from 'h3'
import { parseJsonBody, unauthorized } from '../../utils/http'
import { loginSchema } from '../../schemas/auth.schema'
import { authenticateUser } from '../../services/auth/account.service'
import { createSession, setSessionCookie } from '../../services/auth/session.service'
import { checkRateLimit, getClientIp } from '../../utils/rate-limit'
import { useDb } from '../../db'
import * as schema from '../../db/schema'
import { eq } from 'drizzle-orm'
import { recordAudit } from '../../services/audit/audit.service'

export default defineEventHandler(async (event) => {
  const ip = getClientIp(event)
  const limit = checkRateLimit({ key: `login:${ip}`, limit: 10, windowMs: 15 * 60 * 1000 })
  if (!limit.allowed) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Too many login attempts. Please try again later.',
    })
  }

  const data = await parseJsonBody(event, loginSchema)

  const limitEmail = checkRateLimit({ key: `login:email:${data.email}`, limit: 10, windowMs: 15 * 60 * 1000 })
  if (!limitEmail.allowed) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Too many login attempts. Please try again later.',
    })
  }

  const user = await authenticateUser(data.email, data.password)
  if (!user) {
    unauthorized('Invalid email or password')
  }

  if (user.status === 'suspended' || user.status === 'deactivated') {
    throw createError({
      statusCode: 403,
      statusMessage: 'This account is not active. Please contact the school office.',
    })
  }

  const db = useDb()
  const [profile] = await db
    .select({ firstName: schema.users.firstName, email: schema.users.email })
    .from(schema.users)
    .where(eq(schema.users.id, user.id))

  const token = await createSession(user.id, { ip, userAgent: event.node?.req?.headers?.['user-agent'] as string | undefined })
  setSessionCookie(event, token)

  await recordAudit({ actorUserId: user.id, action: 'user.login', resourceType: 'user', resourceId: user.id, ip })

  return {
    user: {
      id: user.id,
      email: profile?.email,
      firstName: profile?.firstName,
    },
  }
})
import { defineEventHandler, createError } from 'h3'
import { parseJsonBody } from '../../utils/http'
import { registerSchema } from '../../schemas/auth.schema'
import { registerStudentAccount } from '../../services/auth/account.service'
import { createSession, setSessionCookie } from '../../services/auth/session.service'
import { checkRateLimit, getClientIp } from '../../utils/rate-limit'

export default defineEventHandler(async (event) => {
  const ip = getClientIp(event)
  const limit = checkRateLimit({ key: `register:${ip}`, limit: 5, windowMs: 60 * 60 * 1000 })
  if (!limit.allowed) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Too many requests. Please try again later.',
    })
  }

  const data = await parseJsonBody(event, registerSchema)

  const result = await registerStudentAccount(
    {
      email: data.email,
      password: data.password,
      firstName: data.firstName,
      middleName: data.middleName ?? null,
      lastName: data.lastName,
      dateOfBirth: data.dateOfBirth ?? null,
      contactNumber: data.contactNumber ?? null,
      address: data.address ?? null,
      intendedGradeLevelId: data.intendedGradeLevelId ?? null,
    },
    { actorUserId: null }
  )

  const token = await createSession(result.id, { ip })
  setSessionCookie(event, token)

  return {
    user: {
      id: result.id,
      email: result.email,
    },
    emailVerificationRequired: result.emailVerificationRequired,
  }
})
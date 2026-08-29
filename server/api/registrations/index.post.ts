import { defineEventHandler } from 'h3'
import { requireAuth } from '../../utils/authorization'
import { parseJsonBody } from '../../utils/http'
import { applicationCreateSchema } from '../../schemas/registration.schema'
import { submitApplication } from '../../services/registration.service'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  const data = await parseJsonBody(event, applicationCreateSchema)
  return await submitApplication(auth.user.id, data)
})
import { defineEventHandler } from 'h3'
import { requireAuth } from '../../utils/authorization'
import { listMyApplications } from '../../services/registration.service'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  return await listMyApplications(auth.user.id)
})
import { defineEventHandler } from 'h3'
import { requireAuth } from '../../utils/authorization'
import { listMyEnrollments } from '../../services/enrollment.service'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  return await listMyEnrollments(auth.user.id)
})

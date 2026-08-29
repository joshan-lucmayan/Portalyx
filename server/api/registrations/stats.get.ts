import { defineEventHandler } from 'h3'
import { requireRoles } from '../../utils/authorization'
import { countApplicationsByStatus } from '../../services/registration.service'

export default defineEventHandler(async (event) => {
  requireRoles(event, ['admin', 'registrar'])
  return await countApplicationsByStatus()
})
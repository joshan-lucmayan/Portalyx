import { defineEventHandler } from 'h3'
import { requireRoles } from '../../utils/authorization'
import { countEnrollmentsByStatus } from '../../services/enrollment.service'

export default defineEventHandler(async (event) => {
  requireRoles(event, ['admin', 'registrar'])
  return await countEnrollmentsByStatus()
})

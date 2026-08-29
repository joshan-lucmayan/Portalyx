import { defineEventHandler } from 'h3'
import { requireRoles } from '../../utils/authorization'
import { listTeachers } from '../../services/academic.service'

export default defineEventHandler(async (event) => {
  requireRoles(event, ['admin', 'registrar'])
  return await listTeachers()
})
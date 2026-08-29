import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireRoles } from '../../utils/authorization'
import { getEnrollment } from '../../services/enrollment.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin', 'registrar'])
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const enrollment = await getEnrollment(id)
  if (!enrollment) throw createError({ statusCode: 404, statusMessage: 'Enrollment not found' })
  if (auth.user.roles.includes('student') && !auth.user.roles.includes('admin') && !auth.user.roles.includes('registrar') && enrollment.studentUserId !== auth.user.id) {
    throw createError({ statusCode: 403, statusMessage: 'Not authorized' })
  }
  return enrollment
})

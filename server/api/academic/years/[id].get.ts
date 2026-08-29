import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { getAcademicYear } from '../../../services/academic.service'

export default defineEventHandler(async (event) => {
  requireRoles(event, ['admin', 'registrar'])
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const row = await getAcademicYear(id)
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Academic year not found' })
  return row
})
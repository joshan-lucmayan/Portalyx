import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireAuth } from '../../../utils/authorization'
import { getGradeSheet } from '../../../services/grading.service'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const sheet = await getGradeSheet(id)
  if (!sheet) throw createError({ statusCode: 404, statusMessage: 'Grade sheet not found' })
  const isStaff = auth.user.roles.includes('admin') || auth.user.roles.includes('registrar')
  if (!isStaff && sheet.teacherUserId !== auth.user.id) {
    throw createError({ statusCode: 403, statusMessage: 'Not authorized' })
  }
  return sheet
})

import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { deleteTeacherAssignment } from '../../../services/academic.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin'])
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  return await deleteTeacherAssignment(auth.user.id, id)
})
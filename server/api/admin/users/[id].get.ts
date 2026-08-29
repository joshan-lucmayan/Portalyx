import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { getUserDetail } from '../../../services/admin.service'

export default defineEventHandler(async (event) => {
  requireRoles(event, ['admin'])
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  return await getUserDetail(id)
})

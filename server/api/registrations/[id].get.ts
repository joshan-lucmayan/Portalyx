import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireRoles } from '../../utils/authorization'
import { getApplication } from '../../services/registration.service'

export default defineEventHandler(async (event) => {
  requireRoles(event, ['admin', 'registrar'])
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const app = await getApplication(id)
  if (!app) throw createError({ statusCode: 404, statusMessage: 'Application not found' })
  return app
})
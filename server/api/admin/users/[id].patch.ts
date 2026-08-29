import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { parseJsonBody } from '../../../utils/http'
import { userUpdateSchema } from '../../../schemas/admin.schema'
import { updateUser } from '../../../services/admin.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin'])
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const data = await parseJsonBody(event, userUpdateSchema)
  return await updateUser(auth.user.id, id, {
    firstName: data.firstName,
    middleName: data.middleName,
    lastName: data.lastName,
    status: data.status,
    roles: data.roles,
  })
})

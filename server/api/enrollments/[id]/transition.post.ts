import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { parseJsonBody } from '../../../utils/http'
import { enrollmentTransitionSchema } from '../../../schemas/enrollment.schema'
import { transitionEnrollment } from '../../../services/enrollment.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin', 'registrar'])
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const data = await parseJsonBody(event, enrollmentTransitionSchema)
  return await transitionEnrollment(auth.user.id, auth.roles, id, {
    toStatus: data.toStatus,
    note: data.note ?? null,
    sectionId: data.sectionId ?? null,
  })
})

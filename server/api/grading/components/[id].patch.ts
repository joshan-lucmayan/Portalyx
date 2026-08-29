import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { parseJsonBody } from '../../../utils/http'
import { gradeComponentUpdateSchema } from '../../../schemas/grade-component.schema'
import { updateGradeComponent } from '../../../services/grading.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin'])
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const data = await parseJsonBody(event, gradeComponentUpdateSchema)
  return await updateGradeComponent(auth.user.id, id, {
    code: data.code,
    name: data.name,
    defaultWeight: data.defaultWeight,
    sortOrder: data.sortOrder,
    isActive: data.isActive,
  })
})

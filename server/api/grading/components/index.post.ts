import { defineEventHandler } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { parseJsonBody } from '../../../utils/http'
import { gradeComponentCreateSchema } from '../../../schemas/grade-component.schema'
import { createGradeComponent } from '../../../services/grading.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin'])
  const data = await parseJsonBody(event, gradeComponentCreateSchema)
  return await createGradeComponent(auth.user.id, {
    code: data.code,
    name: data.name,
    defaultWeight: data.defaultWeight,
    sortOrder: data.sortOrder ?? 0,
    isActive: data.isActive ?? true,
  })
})

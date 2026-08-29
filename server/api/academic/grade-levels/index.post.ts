import { defineEventHandler } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { parseJsonBody } from '../../../utils/http'
import { gradeLevelCreateSchema } from '../../../schemas/academic.schema'
import { createGradeLevel } from '../../../services/academic.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin'])
  const data = await parseJsonBody(event, gradeLevelCreateSchema)
  return await createGradeLevel(auth.user.id, data)
})
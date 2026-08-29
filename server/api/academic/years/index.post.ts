import { defineEventHandler } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { parseJsonBody } from '../../../utils/http'
import { academicYearCreateSchema } from '../../../schemas/academic.schema'
import { createAcademicYear } from '../../../services/academic.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin'])
  const data = await parseJsonBody(event, academicYearCreateSchema)
  return await createAcademicYear(auth.user.id, data)
})
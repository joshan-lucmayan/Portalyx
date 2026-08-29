import { defineEventHandler } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { parseJsonBody } from '../../../utils/http'
import { subjectCreateSchema } from '../../../schemas/academic.schema'
import { createSubject } from '../../../services/academic.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin'])
  const data = await parseJsonBody(event, subjectCreateSchema)
  return await createSubject(auth.user.id, data)
})
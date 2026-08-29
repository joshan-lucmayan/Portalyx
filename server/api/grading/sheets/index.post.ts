import { defineEventHandler } from 'h3'
import { requireAuth } from '../../../utils/authorization'
import { parseJsonBody } from '../../../utils/http'
import { sheetCreateSchema } from '../../../schemas/grading.schema'
import { getOrCreateGradeSheet } from '../../../services/grading.service'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  const data = await parseJsonBody(event, sheetCreateSchema)
  return await getOrCreateGradeSheet(auth.user.id, auth.roles, data)
})

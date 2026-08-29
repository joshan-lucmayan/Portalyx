import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireAuth } from '../../../../utils/authorization'
import { parseJsonBody } from '../../../../utils/http'
import { sheetEntriesUpdateSchema } from '../../../../schemas/grading.schema'
import { updateGradeEntries } from '../../../../services/grading.service'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const data = await parseJsonBody(event, sheetEntriesUpdateSchema)
  return await updateGradeEntries(auth.user.id, auth.roles, id, data.entries)
})

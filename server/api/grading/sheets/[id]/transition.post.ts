import { defineEventHandler, getRouterParam, createError } from 'h3'
import { requireAuth } from '../../../../utils/authorization'
import { parseJsonBody } from '../../../../utils/http'
import { sheetTransitionSchema } from '../../../../schemas/grading.schema'
import { transitionGradeSheet } from '../../../../services/grading.service'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const data = await parseJsonBody(event, sheetTransitionSchema)
  return await transitionGradeSheet(auth.user.id, auth.roles, id, {
    toStatus: data.toStatus,
    note: data.note ?? null,
  })
})

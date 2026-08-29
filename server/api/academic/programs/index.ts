import { defineEventHandler } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { listPrograms, createProgram } from '../../../services/academic.service'
import { parseJsonBody } from '../../../utils/http'
import { programCreateSchema } from '../../../schemas/academic.schema'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin', 'registrar'])
  if (event.method === 'POST') {
    const data = await parseJsonBody(event, programCreateSchema)
    return await createProgram(auth.user.id, data)
  }
  return await listPrograms()
})
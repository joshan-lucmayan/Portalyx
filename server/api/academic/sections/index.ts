import { defineEventHandler, getQuery } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { parseJsonBody } from '../../../utils/http'
import { sectionCreateSchema } from '../../../schemas/academic.schema'
import { listSections, createSection } from '../../../services/academic.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin', 'registrar'])
  if (event.method === 'POST') {
    const data = await parseJsonBody(event, sectionCreateSchema)
    return await createSection(auth.user.id, data)
  }
  const q = getQuery(event)
  return await listSections({
    academicYearId: typeof q.academicYearId === 'string' ? q.academicYearId : undefined,
    gradeLevelId: typeof q.gradeLevelId === 'string' ? q.gradeLevelId : undefined,
  })
})
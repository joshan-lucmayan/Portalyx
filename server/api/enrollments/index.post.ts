import { defineEventHandler } from 'h3'
import { requireRoles } from '../../utils/authorization'
import { parseJsonBody } from '../../utils/http'
import { enrollmentCreateSchema } from '../../schemas/enrollment.schema'
import { createEnrollment } from '../../services/enrollment.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin', 'registrar'])
  const data = await parseJsonBody(event, enrollmentCreateSchema)
  return await createEnrollment(auth.user.id, auth.roles, {
    applicationId: data.applicationId ?? null,
    studentUserId: data.studentUserId ?? null,
    academicYearId: data.academicYearId,
    gradeLevelId: data.gradeLevelId,
    sectionId: data.sectionId ?? null,
    note: data.note ?? null,
  })
})

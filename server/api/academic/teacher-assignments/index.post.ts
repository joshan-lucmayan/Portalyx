import { defineEventHandler } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { parseJsonBody } from '../../../utils/http'
import { teacherAssignmentCreateSchema } from '../../../schemas/academic.schema'
import { createTeacherAssignment } from '../../../services/academic.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin'])
  const data = await parseJsonBody(event, teacherAssignmentCreateSchema)
  return await createTeacherAssignment(auth.user.id, data)
})
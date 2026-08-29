import { defineEventHandler, getQuery } from 'h3'
import { requireRoles } from '../../../utils/authorization'
import { listTeacherAssignments } from '../../../services/academic.service'

export default defineEventHandler(async (event) => {
  const auth = requireRoles(event, ['admin', 'registrar', 'teacher'])
  const q = getQuery(event)
  const isStaff = auth.roles.includes('admin') || auth.roles.includes('registrar')
  const teacherUserId = isStaff
    ? (typeof q.teacherUserId === 'string' ? q.teacherUserId : undefined)
    : auth.user.id
  return await listTeacherAssignments({
    academicYearId: typeof q.academicYearId === 'string' ? q.academicYearId : undefined,
    teacherUserId,
    sectionId: typeof q.sectionId === 'string' ? q.sectionId : undefined,
  })
})
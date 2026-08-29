import { defineEventHandler, getQuery } from 'h3'
import { requireAuth } from '../../../utils/authorization'
import { listGradeSheets } from '../../../services/grading.service'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  const q = getQuery(event)
  const isStaff = auth.user.roles.includes('admin') || auth.user.roles.includes('registrar')
  const teacherUserIdParam = typeof q.teacherUserId === 'string' ? q.teacherUserId : undefined
  return await listGradeSheets({
    teacherUserId: isStaff ? teacherUserIdParam : auth.user.id,
    academicYearId: typeof q.academicYearId === 'string' ? q.academicYearId : undefined,
    gradingPeriodId: typeof q.gradingPeriodId === 'string' ? q.gradingPeriodId : undefined,
    status: typeof q.status === 'string' ? (q.status as never) : undefined,
    search: typeof q.search === 'string' ? q.search : undefined,
  })
})

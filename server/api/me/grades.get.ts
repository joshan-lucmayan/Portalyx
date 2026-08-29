import { defineEventHandler } from 'h3'
import { requireAuth } from '../../utils/authorization'
import { listReleasedGradesForStudent } from '../../services/grading.service'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)
  return await listReleasedGradesForStudent(auth.user.id)
})

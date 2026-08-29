import { defineEventHandler } from 'h3'
import { requireAuth } from '../../utils/authorization'
import { getMeOverview } from '../../services/me.service'

export default defineEventHandler(async (event) => {
  requireAuth(event)
  return await getMeOverview(event)
})
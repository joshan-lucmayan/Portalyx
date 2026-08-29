import { defineEventHandler } from 'h3'
import { listGradeLevels } from '../../../services/academic.service'

export default defineEventHandler(async () => {
  return await listGradeLevels()
})

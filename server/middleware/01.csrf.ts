import { defineEventHandler, getRequestHeader, getRequestURL, createError, setResponseHeader } from 'h3'

export default defineEventHandler((event) => {
  const method = event.method?.toUpperCase() ?? 'GET'
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return

  setResponseHeader(event, 'Vary', 'Origin')

  const origin = getRequestHeader(event, 'origin')
  const site = getRequestHeader(event, 'sec-fetch-site')

  if (origin) {
    const expectedHost = getRequestURL(event).host
    let originHost: string
    try {
      originHost = new URL(origin).host
    } catch {
      throw createError({ statusCode: 403, statusMessage: 'Cross-site request blocked' })
    }
    if (originHost !== expectedHost) {
      throw createError({ statusCode: 403, statusMessage: 'Cross-site request blocked' })
    }
    return
  }

  if (site && site !== 'same-origin' && site !== 'none') {
    throw createError({ statusCode: 403, statusMessage: 'Cross-site request blocked' })
  }
})
import { createError, readBody, type H3Event } from 'h3'
import type { ZodType } from 'zod'

export function badRequest(message: string, data?: unknown): never {
  throw createError({ statusCode: 400, statusMessage: message, data })
}

export function unauthorized(message = 'Authentication required'): never {
  throw createError({ statusCode: 401, statusMessage: message })
}

export function forbidden(message = 'You do not have permission to perform this action'): never {
  throw createError({ statusCode: 403, statusMessage: message })
}

export function notFound(message = 'Resource not found'): never {
  throw createError({ statusCode: 404, statusMessage: message })
}

export function conflict(message: string): never {
  throw createError({ statusCode: 409, statusMessage: message })
}

export function unprocessable(message: string, data?: unknown): never {
  throw createError({ statusCode: 422, statusMessage: message, data })
}

export async function parseJsonBody<T>(event: H3Event, schema: ZodType<T>): Promise<T> {
  const body = await readBody(event as unknown as Parameters<typeof readBody>[0])
  const result = schema.safeParse(body)
  if (!result.success) {
    const issues = result.error.issues
    const fieldErrors: Record<string, string> = {}
    for (const issue of issues) {
      const path = issue.path.join('.')
      if (path && !fieldErrors[path]) {
        fieldErrors[path] = issue.message
      }
    }
    unprocessable('Validation failed', { fieldErrors })
  }
  return result.data
}

export function pgErrorCode(err: unknown): string | undefined {
  if (!err || typeof err !== 'object') return undefined
  const e = err as { code?: string; cause?: { code?: string } }
  return e.code ?? e.cause?.code
}

export function fieldErrorsToObject(error: { issues: Array<{ path: (string | number)[]; message: string }> }): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const path = issue.path.join('.')
    if (path && !out[path]) {
      out[path] = issue.message
    }
  }
  return out
}
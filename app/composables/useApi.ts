export interface ApiError extends Error {
  statusCode: number
  fieldErrors: Record<string, string>
  data: unknown
}

export function normalizeApiError(err: unknown): ApiError {
  if (err && typeof err === 'object' && 'statusCode' in err) {
    const e = err as Record<string, unknown>
    const data = e.data as { fieldErrors?: Record<string, string> } | undefined
    return {
      name: 'ApiError',
      message: (e.statusMessage as string) || (e.message as string) || 'Request failed',
      statusCode: e.statusCode as number,
      fieldErrors: data?.fieldErrors ?? {},
      data: e.data,
    } as ApiError
  }
  return {
    name: 'ApiError',
    message: 'Network error. Please try again.',
    statusCode: 0,
    fieldErrors: {},
    data: null,
  } as ApiError
}

export async function apiFetch<T>(url: string, options: Record<string, unknown> = {}): Promise<T> {
  try {
    const fetcher = import.meta.server ? useRequestFetch() : $fetch
    return (await fetcher(url, options as Parameters<typeof $fetch>[1])) as T
  } catch (err) {
    throw normalizeApiError(err)
  }
}
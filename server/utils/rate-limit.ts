import { getRequestIP, getRequestHeader, type H3Event } from 'h3'

interface BucketState {
  count: number
  resetAt: number
}

const buckets = new Map<string, BucketState>()

export interface RateLimitOptions {
  key: string
  limit: number
  windowMs: number
}

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  retryAfterMs: number
}

export function checkRateLimit(options: RateLimitOptions): RateLimitResult {
  if (process.env.RATE_LIMIT_DISABLED === 'true') {
    return { allowed: true, remaining: options.limit, retryAfterMs: 0 }
  }
  const now = Date.now()
  const state = buckets.get(options.key)

  if (!state || state.resetAt <= now) {
    buckets.set(options.key, { count: 1, resetAt: now + options.windowMs })
    return { allowed: true, remaining: options.limit - 1, retryAfterMs: 0 }
  }

  if (state.count >= options.limit) {
    return { allowed: false, remaining: 0, retryAfterMs: state.resetAt - now }
  }

  state.count += 1
  return { allowed: true, remaining: options.limit - state.count, retryAfterMs: 0 }
}

export function getClientIp(event: H3Event): string {
  return getRequestIP(event, { xForwardedFor: true }) || 'unknown'
}

export function getRateKey(event: H3Event, bucket: string, identifier?: string): string {
  const ip = getClientIp(event)
  return identifier ? `${bucket}:${ip}:${identifier}` : `${bucket}:${ip}`
}

export function rateLimitKeyParts(bucket: string, ip: string, identifier?: string): string {
  return identifier ? `${bucket}:${ip}:${identifier}` : `${bucket}:${ip}`
}

export function _resetRateLimitsForTests(): void {
  buckets.clear()
}

export function getRequestOriginAndSite(event: H3Event): { origin: string | null; site: string | null } {
  return {
    origin: getRequestHeader(event, 'origin') ?? null,
    site: getRequestHeader(event, 'sec-fetch-site') ?? null,
  }
}
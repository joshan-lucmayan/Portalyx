import { describe, it, expect, beforeEach } from 'vitest'
import { checkRateLimit, _resetRateLimitsForTests } from '../../server/utils/rate-limit'

describe('rate limiter', () => {
  beforeEach(() => _resetRateLimitsForTests())

  it('allows up to the limit then blocks', () => {
    for (let i = 0; i < 3; i++) {
      const r = checkRateLimit({ key: 'b', limit: 3, windowMs: 60_000 })
      expect(r.allowed).toBe(true)
    }
    const blocked = checkRateLimit({ key: 'b', limit: 3, windowMs: 60_000 })
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterMs).toBeGreaterThan(0)
  })

  it('isolates keys', () => {
    for (let i = 0; i < 2; i++) {
      checkRateLimit({ key: 'a', limit: 2, windowMs: 60_000 })
    }
    const aBlocked = checkRateLimit({ key: 'a', limit: 2, windowMs: 60_000 })
    const bAllowed = checkRateLimit({ key: 'b', limit: 2, windowMs: 60_000 })
    expect(aBlocked.allowed).toBe(false)
    expect(bAllowed.allowed).toBe(true)
  })
})
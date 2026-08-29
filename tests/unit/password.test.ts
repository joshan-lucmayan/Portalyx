import { describe, it, expect } from 'vitest'
import { hashPassword, verifyPassword } from '../../server/services/auth/password.service'

describe('password service', () => {
  it('hashes and verifies a password', async () => {
    const hash = await hashPassword('CorrectHorse-Battery-9')
    expect(hash).toMatch(/^scrypt\$16384\$8\$1\$/)
    expect(await verifyPassword('CorrectHorse-Battery-9', hash)).toBe(true)
  })

  it('rejects an incorrect password', async () => {
    const hash = await hashPassword('CorrectHorse-Battery-9')
    expect(await verifyPassword('wrong-password', hash)).toBe(false)
  })

  it('produces different hashes for the same password (salted)', async () => {
    const a = await hashPassword('SamePassword-12345')
    const b = await hashPassword('SamePassword-12345')
    expect(a).not.toBe(b)
  })

  it('rejects malformed stored hashes safely', async () => {
    expect(await verifyPassword('whatever', 'not-a-valid-hash')).toBe(false)
    expect(await verifyPassword('whatever', '')).toBe(false)
  })
})
import { describe, it, expect } from 'vitest'
import { registerSchema, loginSchema, changePasswordSchema } from '../../server/schemas/auth.schema'

describe('auth schemas', () => {
  it('rejects weak passwords on register', () => {
    const result = registerSchema.safeParse({
      firstName: 'A',
      lastName: 'B',
      email: 'a@b.test',
      password: 'short',
      confirmPassword: 'short',
      dateOfBirth: '2010-01-01',
      acceptTerms: true,
    })
    expect(result.success).toBe(false)
  })

  it('requires matching password confirmation', () => {
    const result = registerSchema.safeParse({
      firstName: 'A',
      lastName: 'B',
      email: 'a@b.test',
      password: 'StrongPass-123',
      confirmPassword: 'Different-123',
      dateOfBirth: '2010-01-01',
      acceptTerms: true,
    })
    expect(result.success).toBe(false)
  })

  it('normalizes email to lowercase', () => {
    const result = registerSchema.safeParse({
      firstName: 'A',
      lastName: 'B',
      email: 'A@B.Test',
      password: 'StrongPass-123',
      confirmPassword: 'StrongPass-123',
      dateOfBirth: '2010-01-01',
      acceptTerms: true,
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.email).toBe('a@b.test')
    }
  })

  it('login requires email and password', () => {
    expect(loginSchema.safeParse({ email: '', password: '' }).success).toBe(false)
    expect(loginSchema.safeParse({ email: 'x@y.test', password: 'pw' }).success).toBe(true)
  })

  it('change password schema enforces match', () => {
    const ok = changePasswordSchema.safeParse({
      currentPassword: 'old',
      newPassword: 'NewStrong-123',
      confirmNewPassword: 'NewStrong-123',
    })
    expect(ok.success).toBe(true)
    const bad = changePasswordSchema.safeParse({
      currentPassword: 'old',
      newPassword: 'NewStrong-123',
      confirmNewPassword: 'NewStrong-456',
    })
    expect(bad.success).toBe(false)
  })
})
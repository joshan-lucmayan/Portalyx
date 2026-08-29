import { z } from 'zod'

export const passwordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(200, 'Password is too long')
  .refine((v) => /[a-z]/.test(v), 'Password must include a lowercase letter')
  .refine((v) => /[A-Z]/.test(v), 'Password must include an uppercase letter')
  .refine((v) => /[0-9]/.test(v), 'Password must include a number')

export const emailSchema = z
  .email('Please enter a valid email address')
  .trim()
  .toLowerCase()
  .min(3)
  .max(255)

export const registerSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required').max(100),
    middleName: z.string().trim().max(100).optional().nullable(),
    lastName: z.string().trim().min(1, 'Last name is required').max(100),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    dateOfBirth: z
      .union([
        z.literal('').transform(() => null),
        z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please provide a valid date')
          .refine((v) => {
            const d = new Date(v)
            const now = new Date()
            const age = (now.getTime() - d.getTime()) / (365.25 * 24 * 60 * 60 * 1000)
            return age >= 3 && age <= 120
          }, 'Date of birth must be between 3 and 120 years ago'),
      ])
      .nullable()
      .optional(),
    contactNumber: z
      .union([
        z.literal('').transform(() => null),
        z.string().trim().max(30),
      ])
      .nullable()
      .optional(),
    address: z
      .union([
        z.literal('').transform(() => null),
        z.string().trim().max(500),
      ])
      .nullable()
      .optional(),
    intendedGradeLevelId: z.string().uuid().nullable().optional(),
    acceptTerms: z.literal(true, { error: 'You must accept the terms' }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
})

export const forgotPasswordSchema = z.object({
  email: emailSchema,
})

export const resetPasswordSchema = z
  .object({
    token: z.string().min(20),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export const verifyEmailSchema = z.object({
  token: z.string().min(20),
})

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'Passwords do not match',
    path: ['confirmNewPassword'],
  })

export type RegisterPayload = z.infer<typeof registerSchema>
export type LoginPayload = z.infer<typeof loginSchema>
export type ForgotPasswordPayload = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordPayload = z.infer<typeof resetPasswordSchema>
export type VerifyEmailPayload = z.infer<typeof verifyEmailSchema>
export type ChangePasswordPayload = z.infer<typeof changePasswordSchema>
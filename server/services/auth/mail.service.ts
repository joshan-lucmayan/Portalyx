import { useDb } from '../../db'
import * as schema from '../../db/schema'
import { and, eq, isNull, gt } from 'drizzle-orm'
import { randomToken, sha256 } from '../../utils/tokens'

export interface MailMessage {
  to: string
  subject: string
  text: string
  html?: string
}

const driver = (process.env.MAIL_DRIVER ?? 'console').toLowerCase()

export async function sendMail(message: MailMessage): Promise<void> {
  if (driver === 'console') {
    console.log('\n=== MAIL (console driver) ===')
    console.log(`To: ${message.to}`)
    console.log(`Subject: ${message.subject}`)
    console.log('---')
    console.log(message.text)
    console.log('=== END MAIL ===\n')
    return
  }
  throw new Error(`Mail driver "${driver}" is not configured. Set MAIL_DRIVER=console for development.`)
}

function appOrigin(): string {
  return process.env.APP_ORIGIN || 'http://localhost:3000'
}

type AnyDb = ReturnType<typeof useDb> | Parameters<Parameters<ReturnType<typeof useDb>['transaction']>[0]>[0]

export async function sendEmailVerification(
  user: { id: string; email: string; firstName: string },
  tx?: AnyDb,
): Promise<string | null> {
  const db: AnyDb = tx ?? useDb()
  const token = randomToken(32)
  const tokenHash = sha256(token)
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)

  await db.insert(schema.authTokens).values({
    userId: user.id,
    type: 'email_verification',
    tokenHash,
    expiresAt,
  })

  const link = `${appOrigin()}/verify-email?token=${token}`
  await sendMail({
    to: user.email,
    subject: 'Verify your Portalyx email',
    text: `Hi ${user.firstName},\n\nPlease verify your email by visiting this link:\n\n${link}\n\nThis link expires in 24 hours.\n\n— Portalyx`,
  })

  return token
}

export async function sendPasswordReset(
  user: { id: string; email: string; firstName: string },
  tx?: AnyDb,
): Promise<string | null> {
  const db: AnyDb = tx ?? useDb()
  await db
    .delete(schema.authTokens)
    .where(and(eq(schema.authTokens.userId, user.id), eq(schema.authTokens.type, 'password_reset')))

  const token = randomToken(32)
  const tokenHash = sha256(token)
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000)

  await db.insert(schema.authTokens).values({
    userId: user.id,
    type: 'password_reset',
    tokenHash,
    expiresAt,
  })

  const link = `${appOrigin()}/reset-password?token=${token}`
  await sendMail({
    to: user.email,
    subject: 'Reset your Portalyx password',
    text: `Hi ${user.firstName},\n\nA password reset was requested. Use the link below to set a new password:\n\n${link}\n\nThis link expires in 1 hour. If you did not request this, you can ignore this email.\n\n— Portalyx`,
  })

  return token
}

export async function consumeToken(token: string, type: 'password_reset' | 'email_verification'): Promise<{ userId: string } | null> {
  const db = useDb()
  const tokenHash = sha256(token)
  const [row] = await db
    .select()
    .from(schema.authTokens)
    .where(
      and(
        eq(schema.authTokens.tokenHash, tokenHash),
        eq(schema.authTokens.type, type),
        gt(schema.authTokens.expiresAt, new Date()),
        isNull(schema.authTokens.usedAt)
      )
    )
  if (!row) return null
  return { userId: row.userId }
}

export async function markTokenUsed(token: string, type: 'password_reset' | 'email_verification'): Promise<void> {
  const db = useDb()
  const tokenHash = sha256(token)
  await db
    .update(schema.authTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(schema.authTokens.tokenHash, tokenHash), eq(schema.authTokens.type, type)))
}
import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number }
) => Promise<Buffer>

const N = 16384
const R = 8
const P = 1
const KEYLEN = 64
const SALT_LEN = 16
const MAXMEM = 64 * 1024 * 1024

const PREFIX = 'scrypt'

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LEN)
  const hash = await scryptAsync(password, salt, KEYLEN, { N, r: R, p: P, maxmem: MAXMEM })
  return `${PREFIX}$${N}$${R}$${P}$${salt.toString('base64url')}$${hash.toString('base64url')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$')
  if (parts.length !== 6 || parts[0] !== PREFIX) return false
  const n = Number(parts[1])
  const r = Number(parts[2])
  const p = Number(parts[3])
  const saltB64 = parts[4]
  const hashB64 = parts[5]
  if (!saltB64 || !hashB64 || !Number.isFinite(n) || !Number.isFinite(r) || !Number.isFinite(p)) {
    return false
  }
  const salt = Buffer.from(saltB64, 'base64url')
  const expected = Buffer.from(hashB64, 'base64url')
  const candidate = await scryptAsync(password, salt, expected.length, { N: n, r, p, maxmem: MAXMEM })
  if (candidate.length !== expected.length) return false
  return timingSafeEqual(candidate, expected)
}
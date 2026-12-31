import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import bcrypt from 'bcryptjs'

const COOKIE_NAME = 'session'
const EXPIRY = '90d'
const BCRYPT_ROUNDS = Number(process.env.BCRYPT_ROUNDS ?? '10')

function getSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET
  if (!secret) throw new Error('SESSION_SECRET is not set')
  return new TextEncoder().encode(secret)
}

export interface SessionPayload {
  userId: number
  householdId: number | null
  name: string
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS)
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash)
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    userId: payload.userId,
    householdId: payload.householdId,
    name: payload.name,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(EXPIRY)
    .sign(getSecret())
}

export async function verifySession(): Promise<SessionPayload | null> {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get(COOKIE_NAME)?.value
    if (!token) return null
    const { payload } = await jwtVerify(token, getSecret())
    if (typeof payload.userId !== 'number') return null
    if (typeof payload.name !== 'string') return null

    // Reject tokens issued before the last password change (signs out other devices)
    const iat = typeof payload.iat === 'number' ? payload.iat : null
    if (iat !== null) {
      const { getAuthRepo } = await import('@/lib/repo')
      const authRepo = await getAuthRepo()
      const passwordChangedAt = await authRepo.getPasswordChangedAt(payload.userId)
      if (passwordChangedAt && passwordChangedAt.getTime() / 1000 > iat) {
        return null
      }
      // Reject sessions for users who were forcibly removed from their household
      const revoked = await authRepo.isSessionRevoked(payload.userId)
      if (revoked) return null
    }

    return {
      userId: payload.userId,
      householdId: typeof payload.householdId === 'number' ? payload.householdId : null,
      name: payload.name,
    }
  } catch {
    return null
  }
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 90,
    path: '/',
  })
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(COOKIE_NAME)
}

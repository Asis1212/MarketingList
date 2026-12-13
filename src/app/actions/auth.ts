'use server'

import { redirect } from 'next/navigation'
import { timingSafeEqual } from 'crypto'
import { signSession, setSessionCookie, clearSessionCookie } from '@/lib/auth'

export async function login(formData: FormData): Promise<{ error: string } | never> {
  const password = String(formData.get('password') ?? '')
  const name = String(formData.get('name') ?? '').trim()

  if (!name) return { error: 'נא להזין שם תצוגה' }

  const appPassword = process.env.APP_PASSWORD ?? ''
  if (!appPassword) return { error: 'APP_PASSWORD is not configured' }

  // Constant-time comparison to prevent timing attacks
  const a = Buffer.from(password)
  const b = Buffer.from(appPassword)
  const match =
    a.length === b.length && timingSafeEqual(a, b)

  if (!match) return { error: 'סיסמה שגויה' }

  const token = await signSession({ name })
  await setSessionCookie(token)
  redirect('/')
}

export async function logout(): Promise<never> {
  await clearSessionCookie()
  redirect('/login')
}

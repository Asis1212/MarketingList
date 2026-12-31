'use server'

import { redirect } from 'next/navigation'
import {
  signSession,
  setSessionCookie,
  clearSessionCookie,
  hashPassword,
  verifyPassword,
  verifySession,
} from '@/lib/auth'
import { getAuthRepo } from '@/lib/repo'
import { z } from 'zod'
import type { ActionResult } from '@/lib/types'

const RATE_LIMIT_MAX = 5
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000

const registerSchema = z.object({
  email: z.string().email('כתובת מייל לא תקינה').toLowerCase(),
  password: z.string().min(6, 'הסיסמה חייבת להכיל לפחות 6 תווים'),
  displayName: z.string().min(1, 'נא להזין שם תצוגה').max(50),
})

const loginSchema = z.object({
  email: z.string().email('כתובת מייל לא תקינה').toLowerCase(),
  password: z.string().min(1, 'נא להזין סיסמה'),
})

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'נא להזין סיסמה נוכחית'),
  newPassword: z.string().min(6, 'הסיסמה החדשה חייבת להכיל לפחות 6 תווים'),
  confirmPassword: z.string().min(1, 'נא לאשר את הסיסמה החדשה'),
}).refine((d) => d.newPassword === d.confirmPassword, {
  message: 'הסיסמאות אינן תואמות',
  path: ['confirmPassword'],
})

const updateDisplayNameSchema = z.object({
  displayName: z.string().min(1, 'נא להזין שם תצוגה').max(50, 'שם תצוגה ארוך מדי'),
})

export async function register(
  formData: FormData
): Promise<{ error: string } | never> {
  const parsed = registerSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    displayName: formData.get('displayName'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'קלט לא תקין' }
  }

  const authRepo = await getAuthRepo()
  const existing = await authRepo.getUserByEmail(parsed.data.email)
  if (existing) return { error: 'כתובת המייל כבר קיימת במערכת' }

  const passwordHash = await hashPassword(parsed.data.password)
  const user = await authRepo.createUser({
    email: parsed.data.email,
    passwordHash,
    displayName: parsed.data.displayName,
  })

  // Session without householdId — middleware redirects to /onboarding
  const token = await signSession({ userId: user.id, householdId: null, name: user.displayName })
  await setSessionCookie(token)
  redirect('/onboarding')
}

export async function login(
  formData: FormData
): Promise<{ error: string } | never> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'קלט לא תקין' }
  }

  const authRepo = await getAuthRepo()
  const rateLimitKey = `login:${parsed.data.email}`

  const attempts = await authRepo.countRecentAttempts(rateLimitKey, RATE_LIMIT_WINDOW_MS)
  if (attempts >= RATE_LIMIT_MAX) {
    return { error: 'יותר מדי ניסיונות כושלים. נסה שוב בעוד 15 דקות.' }
  }

  const user = await authRepo.getUserByEmail(parsed.data.email)
  if (!user) {
    await authRepo.recordAttempt(rateLimitKey, RATE_LIMIT_WINDOW_MS)
    return { error: `לא קיים חשבון עם כתובת המייל ${parsed.data.email}` }
  }

  const match = await verifyPassword(parsed.data.password, user.passwordHash)
  if (!match) {
    await authRepo.recordAttempt(rateLimitKey, RATE_LIMIT_WINDOW_MS)
    return { error: 'הסיסמה שגויה' }
  }

  // Clear any forced-removal revocation so the user can log back in normally
  await authRepo.clearSessionRevocation(user.id)

  const householdId = await authRepo.getUserHouseholdId(user.id)
  const token = await signSession({ userId: user.id, householdId, name: user.displayName })
  await setSessionCookie(token)
  redirect(householdId ? '/' : '/onboarding')
}

export async function logout(): Promise<never> {
  await clearSessionCookie()
  redirect('/login')
}

export async function changePassword(
  formData: FormData
): Promise<ActionResult<void>> {
  const session = await verifySession()
  if (!session) return { success: false, error: 'לא מחובר' }

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get('currentPassword'),
    newPassword: formData.get('newPassword'),
    confirmPassword: formData.get('confirmPassword'),
  })
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'קלט לא תקין' }
  }

  const authRepo = await getAuthRepo()
  const user = await authRepo.getUserById(session.userId)
  if (!user) return { success: false, error: 'המשתמש לא נמצא' }

  const match = await verifyPassword(parsed.data.currentPassword, user.passwordHash)
  if (!match) return { success: false, error: 'הסיסמה הנוכחית שגויה' }

  const newHash = await hashPassword(parsed.data.newPassword)
  await authRepo.updatePassword(session.userId, newHash)

  // Reissue session so the current device stays logged in after the password change
  const token = await signSession({ userId: session.userId, householdId: session.householdId, name: session.name })
  await setSessionCookie(token)

  return { success: true, data: undefined }
}

export async function updateDisplayName(
  formData: FormData
): Promise<ActionResult<{ displayName: string }>> {
  const session = await verifySession()
  if (!session) return { success: false, error: 'לא מחובר' }

  const parsed = updateDisplayNameSchema.safeParse({
    displayName: formData.get('displayName'),
  })
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'קלט לא תקין' }
  }

  const authRepo = await getAuthRepo()
  await authRepo.updateDisplayName(session.userId, parsed.data.displayName)

  // Re-issue session so the name claim reflects the update
  const token = await signSession({
    userId: session.userId,
    householdId: session.householdId,
    name: parsed.data.displayName,
  })
  await setSessionCookie(token)

  return { success: true, data: { displayName: parsed.data.displayName } }
}

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint8Array(6)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}

export async function createInvite(): Promise<ActionResult<{ code: string }>> {
  const session = await verifySession()
  if (!session || !session.householdId) return { success: false, error: 'לא מחובר' }

  const authRepo = await getAuthRepo()
  const code = generateCode()
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  await authRepo.createInvite({
    householdId: session.householdId,
    createdBy: session.userId,
    code,
    expiresAt,
  })
  return { success: true, data: { code } }
}

export async function createHousehold(): Promise<{ error: string } | never> {
  const session = await verifySession()
  if (!session) return { error: 'לא מחובר' }

  const authRepo = await getAuthRepo()
  const household = await authRepo.createHousehold()
  await authRepo.addHouseholdMember({
    householdId: household.id,
    userId: session.userId,
    role: 'owner',
  })

  const token = await signSession({
    userId: session.userId,
    householdId: household.id,
    name: session.name,
  })
  await setSessionCookie(token)
  redirect('/')
}

export async function joinHousehold(
  formData: FormData
): Promise<{ error: string } | never> {
  const session = await verifySession()
  if (!session) return { error: 'לא מחובר' }

  const code = String(formData.get('code') ?? '').trim().toUpperCase()
  if (!code) return { error: 'נא להזין קוד הזמנה' }

  const authRepo = await getAuthRepo()
  const rateLimitKey = `invite:${session.userId}`

  const attempts = await authRepo.countRecentAttempts(rateLimitKey, RATE_LIMIT_WINDOW_MS)
  if (attempts >= RATE_LIMIT_MAX) {
    return { error: 'יותר מדי ניסיונות כושלים. נסה שוב בעוד 15 דקות.' }
  }

  const result = await authRepo.redeemInvite({ code, usedBy: session.userId })
  if ('error' in result) {
    await authRepo.recordAttempt(rateLimitKey, RATE_LIMIT_WINDOW_MS)
    if (result.error === 'expired') return { error: `קוד ההזמנה ${code} פג תוקפו` }
    if (result.error === 'already_used') return { error: `קוד ההזמנה ${code} כבר נוצל` }
    return { error: `קוד ההזמנה ${code} לא קיים` }
  }

  await authRepo.addHouseholdMember({
    householdId: result.householdId,
    userId: session.userId,
    role: 'member',
  })

  const token = await signSession({
    userId: session.userId,
    householdId: result.householdId,
    name: session.name,
  })
  await setSessionCookie(token)
  redirect('/')
}

const removeMemberSchema = z.object({
  userId: z.coerce.number().int().positive(),
})

export async function removeMember(formData: FormData): Promise<ActionResult<void>> {
  const session = await verifySession()
  if (!session || !session.householdId) return { success: false, error: 'לא מחובר' }

  const parsed = removeMemberSchema.safeParse({ userId: formData.get('userId') })
  if (!parsed.success) return { success: false, error: 'קלט לא תקין' }

  const targetUserId = parsed.data.userId

  // Caller cannot remove themselves
  if (targetUserId === session.userId) return { success: false, error: 'לא ניתן להסיר את עצמך' }

  const authRepo = await getAuthRepo()
  const members = await authRepo.getHouseholdMembers(session.householdId)

  const callerMember = members.find((m) => m.userId === session.userId)
  if (!callerMember || callerMember.role !== 'owner') {
    return { success: false, error: 'רק מנהל הבית יכול להסיר חברים' }
  }

  const targetMember = members.find((m) => m.userId === targetUserId)
  if (!targetMember) return { success: false, error: 'החבר לא נמצא בבית זה' }
  if (targetMember.role === 'owner') return { success: false, error: 'לא ניתן להסיר מנהל' }

  await authRepo.removeHouseholdMember(session.householdId, targetUserId)
  await authRepo.revokeUserSession(targetUserId)

  const { revalidatePath } = await import('next/cache')
  revalidatePath('/settings')

  return { success: true, data: undefined }
}

export async function leaveHousehold(): Promise<ActionResult<void>> {
  const session = await verifySession()
  if (!session || !session.householdId) return { success: false, error: 'לא מחובר' }

  const authRepo = await getAuthRepo()
  const members = await authRepo.getHouseholdMembers(session.householdId)

  const callerMember = members.find((m) => m.userId === session.userId)
  if (!callerMember) return { success: false, error: 'המשתמש לא נמצא בבית זה' }
  if (callerMember.role === 'owner') return { success: false, error: 'המנהל לא יכול לעזוב את הבית' }

  await authRepo.removeHouseholdMember(session.householdId, session.userId)

  // Re-issue session without householdId — middleware will redirect to /onboarding
  const token = await signSession({ userId: session.userId, householdId: null, name: session.name })
  await setSessionCookie(token)
  redirect('/onboarding')
}

const deleteAccountSchema = z.object({
  password: z.string().min(1, 'נא להזין סיסמה'),
})

export async function deleteAccount(formData: FormData): Promise<ActionResult<void>> {
  const session = await verifySession()
  if (!session) return { success: false, error: 'לא מחובר' }

  const parsed = deleteAccountSchema.safeParse({ password: formData.get('password') })
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'קלט לא תקין' }

  const authRepo = await getAuthRepo()
  const user = await authRepo.getUserById(session.userId)
  if (!user) return { success: false, error: 'המשתמש לא נמצא' }

  const match = await verifyPassword(parsed.data.password, user.passwordHash)
  if (!match) return { success: false, error: 'הסיסמה שגויה' }

  const householdId = session.householdId
  let deleteHouseholdId: number | null = null

  if (householdId) {
    const members = await authRepo.getHouseholdMembers(householdId)
    const callerMember = members.find((m) => m.userId === session.userId)
    const otherMembers = members.filter((m) => m.userId !== session.userId)

    if (callerMember?.role === 'owner') {
      if (otherMembers.length === 0) {
        // Sole owner — delete the household too
        deleteHouseholdId = householdId
      } else if (otherMembers.length === 1) {
        // Auto-transfer ownership to the remaining member
        await authRepo.transferHouseholdOwnership(householdId, session.userId, otherMembers[0].userId)
      } else {
        return { success: false, error: 'יש יותר מחבר אחד בבית. העבר בעלות ידנית לפני המחיקה.' }
      }
    }
  }

  await authRepo.deleteUser(session.userId, deleteHouseholdId)
  await clearSessionCookie()
  redirect('/register')
}

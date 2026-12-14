'use server'

import { revalidatePath } from 'next/cache'
import { getRepo } from '@/lib/repo'
import { verifySession } from '@/lib/auth'
import {
  completePurchaseSchema,
  copyPurchaseToListSchema,
} from '@/lib/validations'
import type { ActionResult, Purchase } from '@/lib/types'

async function requireSession() {
  const session = await verifySession()
  if (!session || !session.householdId) return null
  return session as typeof session & { householdId: number }
}

export async function completePurchase(params: {
  totalAmount?: number | null
  store?: string | null
  prices?: { productId: number; unitPrice: number }[]
}): Promise<ActionResult<Purchase>> {
  const session = await requireSession()
  if (!session) return { success: false, error: 'לא מחובר' }

  const parsed = completePurchaseSchema.safeParse(params)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'קלט לא תקין' }
  }
  try {
    const repo = await getRepo()
    const purchase = await repo.completePurchase({
      ...parsed.data,
      householdId: session.householdId,
      completedBy: session.name,
    })
    revalidatePath('/')
    revalidatePath('/history')
    return { success: true, data: purchase }
  } catch (e) {
    const message = e instanceof Error ? e.message : 'שגיאה בסיום הקנייה'
    return { success: false, error: message }
  }
}

export async function copyPurchaseToList(id: number): Promise<ActionResult<void>> {
  const session = await requireSession()
  if (!session) return { success: false, error: 'לא מחובר' }

  const parsed = copyPurchaseToListSchema.safeParse({ id })
  if (!parsed.success) {
    return { success: false, error: 'מזהה קנייה לא תקין' }
  }
  try {
    const repo = await getRepo()
    await repo.copyPurchaseToList(session.householdId, parsed.data.id, session.name)
    revalidatePath('/')
    return { success: true, data: undefined }
  } catch {
    return { success: false, error: 'שגיאה בהעתקת הקנייה' }
  }
}

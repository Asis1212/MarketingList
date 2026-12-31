'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getRepo } from '@/lib/repo'
import { verifySession } from '@/lib/auth'
import {
  completePurchaseSchema,
  copyPurchaseToListSchema,
  updatePurchaseSchema,
  deletePurchaseSchema,
  getSpendingSummarySchema,
} from '@/lib/validations'
import type { ActionResult, Purchase, PurchaseWithItems, MonthlySpending } from '@/lib/types'

export async function loadMorePurchases(
  page: number
): Promise<ActionResult<{ purchases: Purchase[]; totalPages: number }>> {
  const session = await requireSession()
  if (!session) return { success: false, error: 'לא מחובר' }
  if (!Number.isInteger(page) || page < 1) return { success: false, error: 'עמוד לא תקין' }
  try {
    const repo = await getRepo()
    const result = await repo.getPurchaseHistory({ householdId: session.householdId, page })
    return { success: true, data: result }
  } catch {
    return { success: false, error: 'שגיאה בטעינת ההיסטוריה' }
  }
}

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
      completedById: session.userId,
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
    await repo.copyPurchaseToList(session.householdId, parsed.data.id, session.name, session.userId)
    revalidatePath('/')
    return { success: true, data: undefined }
  } catch {
    return { success: false, error: 'שגיאה בהעתקת הקנייה' }
  }
}

export async function updatePurchase(params: {
  id: number
  store?: string | null
  totalAmount?: number | null
  itemPrices?: { purchaseItemId: number; unitPrice: number | null }[]
}): Promise<ActionResult<PurchaseWithItems>> {
  const session = await requireSession()
  if (!session) return { success: false, error: 'לא מחובר' }

  const parsed = updatePurchaseSchema.safeParse(params)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'קלט לא תקין' }
  }
  try {
    const repo = await getRepo()
    const purchase = await repo.updatePurchase({
      householdId: session.householdId,
      ...parsed.data,
    })
    revalidatePath('/history')
    revalidatePath(`/history/${parsed.data.id}`)
    return { success: true, data: purchase }
  } catch (e) {
    const message = e instanceof Error ? e.message : 'שגיאה בעדכון הקנייה'
    return { success: false, error: message }
  }
}

export async function deletePurchase(id: number): Promise<ActionResult<void>> {
  const session = await requireSession()
  if (!session) return { success: false, error: 'לא מחובר' }

  const parsed = deletePurchaseSchema.safeParse({ id })
  if (!parsed.success) {
    return { success: false, error: 'מזהה קנייה לא תקין' }
  }
  try {
    const repo = await getRepo()
    await repo.deletePurchase(session.householdId, parsed.data.id)
    revalidatePath('/history')
    redirect('/history')
  } catch (e) {
    if (e instanceof Error && e.message === 'NEXT_REDIRECT') throw e
    const message = e instanceof Error ? e.message : 'שגיאה במחיקת הקנייה'
    return { success: false, error: message }
  }
}

export async function fetchSpendingSummary(months: number): Promise<ActionResult<MonthlySpending[]>> {
  const session = await requireSession()
  if (!session) return { success: false, error: 'לא מחובר' }

  const parsed = getSpendingSummarySchema.safeParse({ months })
  if (!parsed.success) return { success: false, error: 'טווח לא תקין' }

  try {
    const repo = await getRepo()
    const data = await repo.getSpendingSummary({ householdId: session.householdId, months: parsed.data.months })
    return { success: true, data }
  } catch {
    return { success: false, error: 'שגיאה בטעינת ההוצאות' }
  }
}

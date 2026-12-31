'use server'

import { revalidatePath } from 'next/cache'
import { getRepo } from '@/lib/repo'
import { verifySession } from '@/lib/auth'
import {
  addProductSchema,
  updateProductSchema,
  setStatusSchema,
  deleteProductSchema,
  getProductSuggestionsSchema,
} from '@/lib/validations'
import type { ActionResult, Product, ProductSuggestion } from '@/lib/types'

async function requireSession() {
  const session = await verifySession()
  if (!session || !session.householdId) return null
  return session as typeof session & { householdId: number }
}

export async function addProduct(
  name: string,
  categoryId: number | null,
  quantity: number
): Promise<ActionResult<Product>> {
  const session = await requireSession()
  if (!session) return { success: false, error: 'לא מחובר' }

  const parsed = addProductSchema.safeParse({ name, categoryId, quantity })
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'קלט לא תקין' }
  }
  try {
    const repo = await getRepo()
    const product = await repo.addProduct({
      householdId: session.householdId,
      name: parsed.data.name,
      categoryId: parsed.data.categoryId,
      quantity: parsed.data.quantity,
      addedBy: session.name,
      addedById: session.userId,
    })
    revalidatePath('/')
    return { success: true, data: product }
  } catch {
    return { success: false, error: 'שגיאה בהוספת המוצר' }
  }
}

export async function updateProduct(
  id: number,
  fields: { name?: string; categoryId?: number | null; quantity?: number }
): Promise<ActionResult<Product>> {
  const session = await requireSession()
  if (!session) return { success: false, error: 'לא מחובר' }

  const parsed = updateProductSchema.safeParse({ id, ...fields })
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'קלט לא תקין' }
  }
  try {
    const repo = await getRepo()
    const product = await repo.updateProduct({ householdId: session.householdId, ...parsed.data })
    revalidatePath('/')
    return { success: true, data: product }
  } catch {
    return { success: false, error: 'שגיאה בעדכון המוצר' }
  }
}

export async function deleteProduct(id: number): Promise<ActionResult<void>> {
  const session = await requireSession()
  if (!session) return { success: false, error: 'לא מחובר' }

  const parsed = deleteProductSchema.safeParse({ id })
  if (!parsed.success) {
    return { success: false, error: 'מזהה מוצר לא תקין' }
  }
  try {
    const repo = await getRepo()
    await repo.deleteProduct(session.householdId, parsed.data.id)
    revalidatePath('/')
    return { success: true, data: undefined }
  } catch {
    return { success: false, error: 'שגיאה במחיקת המוצר' }
  }
}

export async function setInCart(id: number, value: boolean): Promise<ActionResult<Product>> {
  const session = await requireSession()
  if (!session) return { success: false, error: 'לא מחובר' }

  const parsed = setStatusSchema.safeParse({ id, value })
  if (!parsed.success) {
    return { success: false, error: 'קלט לא תקין' }
  }
  try {
    const repo = await getRepo()
    const product = await repo.setInCart(session.householdId, parsed.data.id, parsed.data.value)
    revalidatePath('/')
    return { success: true, data: product }
  } catch {
    return { success: false, error: 'שגיאה בעדכון סטטוס' }
  }
}

export async function setUnavailable(id: number, value: boolean): Promise<ActionResult<Product>> {
  const session = await requireSession()
  if (!session) return { success: false, error: 'לא מחובר' }

  const parsed = setStatusSchema.safeParse({ id, value })
  if (!parsed.success) {
    return { success: false, error: 'קלט לא תקין' }
  }
  try {
    const repo = await getRepo()
    const product = await repo.setUnavailable(session.householdId, parsed.data.id, parsed.data.value)
    revalidatePath('/')
    return { success: true, data: product }
  } catch {
    return { success: false, error: 'שגיאה בעדכון סטטוס' }
  }
}

export async function clearCart(): Promise<ActionResult<void>> {
  const session = await requireSession()
  if (!session) return { success: false, error: 'לא מחובר' }

  try {
    const repo = await getRepo()
    await repo.clearCart(session.householdId)
    revalidatePath('/')
    return { success: true, data: undefined }
  } catch {
    return { success: false, error: 'שגיאה בניקוי העגלה' }
  }
}

export async function fetchProductSuggestions(
  query: string
): Promise<ProductSuggestion[]> {
  const session = await requireSession()
  if (!session) return []

  const parsed = getProductSuggestionsSchema.safeParse({ query })
  if (!parsed.success) return []
  try {
    const repo = await getRepo()
    return await repo.getProductSuggestions(session.householdId, parsed.data.query)
  } catch {
    return []
  }
}

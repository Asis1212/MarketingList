import { getRepo } from '@/lib/repo'
import { verifySession } from '@/lib/auth'
import {
  getPurchaseHistorySchema,
  getPurchaseByIdSchema,
  getProductSuggestionsSchema,
  getSpendingSummarySchema,
} from '@/lib/validations'
import type { Purchase, PurchaseWithItems, ProductSuggestion, MonthlySpending } from '@/lib/types'

async function requireHouseholdId(): Promise<number | null> {
  const session = await verifySession()
  return session?.householdId ?? null
}

export async function getPurchaseHistory(
  page = 1
): Promise<{ purchases: Purchase[]; totalPages: number }> {
  const householdId = await requireHouseholdId()
  if (!householdId) return { purchases: [], totalPages: 1 }
  const { page: p } = getPurchaseHistorySchema.parse({ page })
  const repo = await getRepo()
  return repo.getPurchaseHistory({ householdId, page: p })
}

export async function getPurchaseById(id: number): Promise<PurchaseWithItems | null> {
  const householdId = await requireHouseholdId()
  if (!householdId) return null
  const { id: validId } = getPurchaseByIdSchema.parse({ id })
  const repo = await getRepo()
  return repo.getPurchaseById(householdId, validId)
}

export async function getProductSuggestions(query: string): Promise<ProductSuggestion[]> {
  const householdId = await requireHouseholdId()
  if (!householdId) return []
  const { query: q } = getProductSuggestionsSchema.parse({ query })
  const repo = await getRepo()
  return repo.getProductSuggestions(householdId, q)
}

export async function getSpendingSummary(months = 6): Promise<MonthlySpending[]> {
  const householdId = await requireHouseholdId()
  if (!householdId) return []
  const { months: m } = getSpendingSummarySchema.parse({ months })
  const repo = await getRepo()
  return repo.getSpendingSummary({ householdId, months: m })
}

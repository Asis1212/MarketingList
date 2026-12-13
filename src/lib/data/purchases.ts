import { getRepo } from '@/lib/repo'
import {
  getPurchaseHistorySchema,
  getPurchaseByIdSchema,
  getProductSuggestionsSchema,
  getSpendingSummarySchema,
} from '@/lib/validations'
import type { Purchase, PurchaseWithItems, ProductSuggestion, MonthlySpending } from '@/lib/types'

export async function getPurchaseHistory(
  page = 1
): Promise<{ purchases: Purchase[]; totalPages: number }> {
  const { page: p } = getPurchaseHistorySchema.parse({ page })
  const repo = await getRepo()
  return repo.getPurchaseHistory({ page: p })
}

export async function getPurchaseById(id: number): Promise<PurchaseWithItems | null> {
  const { id: validId } = getPurchaseByIdSchema.parse({ id })
  const repo = await getRepo()
  return repo.getPurchaseById(validId)
}

export async function getProductSuggestions(query: string): Promise<ProductSuggestion[]> {
  const { query: q } = getProductSuggestionsSchema.parse({ query })
  const repo = await getRepo()
  return repo.getProductSuggestions(q)
}

export async function getSpendingSummary(months = 6): Promise<MonthlySpending[]> {
  const { months: m } = getSpendingSummarySchema.parse({ months })
  const repo = await getRepo()
  return repo.getSpendingSummary({ months: m })
}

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
  return getRepo().getPurchaseHistory({ page: p })
}

export async function getPurchaseById(id: number): Promise<PurchaseWithItems | null> {
  const { id: validId } = getPurchaseByIdSchema.parse({ id })
  return getRepo().getPurchaseById(validId)
}

export async function getProductSuggestions(query: string): Promise<ProductSuggestion[]> {
  const { query: q } = getProductSuggestionsSchema.parse({ query })
  return getRepo().getProductSuggestions(q)
}

export async function getSpendingSummary(months = 6): Promise<MonthlySpending[]> {
  const { months: m } = getSpendingSummarySchema.parse({ months })
  return getRepo().getSpendingSummary({ months: m })
}

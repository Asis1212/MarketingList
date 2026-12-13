import type {
  Category,
  Product,
  PurchaseWithItems,
  Purchase,
  ProductSuggestion,
  MonthlySpending,
} from '@/lib/types'
import type { CompletePurchaseInput } from '@/lib/validations'

export interface ShoppingRepository {
  // Products (active shopping list)
  getList(): Promise<Product[]>
  getCategories(): Promise<Category[]>
  addProduct(params: {
    name: string
    categoryId: number | null
    quantity: number
    addedBy: string | null
  }): Promise<Product>
  updateProduct(params: {
    id: number
    name?: string
    categoryId?: number | null
    quantity?: number
  }): Promise<Product>
  deleteProduct(id: number): Promise<void>
  setInCart(id: number, value: boolean): Promise<Product>
  setUnavailable(id: number, value: boolean): Promise<Product>

  // Purchases
  completePurchase(
    params: CompletePurchaseInput & { completedBy: string }
  ): Promise<Purchase>
  getPurchaseHistory(params: { page: number }): Promise<{
    purchases: Purchase[]
    totalPages: number
  }>
  getPurchaseById(id: number): Promise<PurchaseWithItems | null>
  copyPurchaseToList(id: number, addedBy: string | null): Promise<void>

  // Sync
  getListVersion(): Promise<string>

  // Autocomplete & analytics
  getProductSuggestions(query: string): Promise<ProductSuggestion[]>
  getSpendingSummary(params: { months: number }): Promise<MonthlySpending[]>
}

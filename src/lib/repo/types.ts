import type {
  Category,
  Product,
  PurchaseWithItems,
  Purchase,
  ProductSuggestion,
  MonthlySpending,
  User,
  Household,
  HouseholdMember,
} from '@/lib/types'
import type { CompletePurchaseInput } from '@/lib/validations'

export interface ShoppingRepository {
  // Products (active shopping list)
  getList(householdId: number): Promise<Product[]>
  getCategories(): Promise<Category[]>
  addProduct(params: {
    householdId: number
    name: string
    categoryId: number | null
    quantity: number
    addedBy: string | null
    addedById: number | null
  }): Promise<Product>
  updateProduct(params: {
    householdId: number
    id: number
    name?: string
    categoryId?: number | null
    quantity?: number
  }): Promise<Product>
  deleteProduct(householdId: number, id: number): Promise<void>
  setInCart(householdId: number, id: number, value: boolean): Promise<Product>
  setUnavailable(householdId: number, id: number, value: boolean): Promise<Product>
  clearCart(householdId: number): Promise<void>

  // Purchases
  completePurchase(
    params: CompletePurchaseInput & { householdId: number; completedBy: string; completedById: number }
  ): Promise<Purchase>
  getPurchaseHistory(params: { householdId: number; page: number }): Promise<{
    purchases: Purchase[]
    totalPages: number
  }>
  getPurchaseById(householdId: number, id: number): Promise<PurchaseWithItems | null>
  copyPurchaseToList(householdId: number, id: number, addedBy: string | null, addedById: number | null): Promise<void>
  updatePurchase(params: {
    householdId: number
    id: number
    store?: string | null
    totalAmount?: number | null
    itemPrices?: { purchaseItemId: number; unitPrice: number | null }[]
  }): Promise<PurchaseWithItems>
  deletePurchase(householdId: number, id: number): Promise<void>

  // Sync
  getListVersion(householdId: number): Promise<string>

  // Autocomplete & analytics
  getProductSuggestions(householdId: number, query: string): Promise<ProductSuggestion[]>
  getSpendingSummary(params: { householdId: number; months: number }): Promise<MonthlySpending[]>
}

export interface AuthRepository {
  createUser(params: {
    email: string
    passwordHash: string
    displayName: string
  }): Promise<User>
  getUserByEmail(email: string): Promise<(User & { passwordHash: string }) | null>
  getUserById(userId: number): Promise<(User & { passwordHash: string }) | null>
  createHousehold(name?: string): Promise<Household>
  addHouseholdMember(params: {
    householdId: number
    userId: number
    role: 'owner' | 'member'
  }): Promise<void>
  getHouseholdById(id: number): Promise<Household | null>
  getHouseholdMembers(householdId: number): Promise<HouseholdMember[]>
  createInvite(params: {
    householdId: number
    createdBy: number
    code: string
    expiresAt: Date
  }): Promise<void>
  redeemInvite(params: {
    code: string
    usedBy: number
  }): Promise<{ householdId: number } | { error: 'not_found' | 'expired' | 'already_used' }>
  getUserHouseholdId(userId: number): Promise<number | null>
  updatePassword(userId: number, passwordHash: string): Promise<void>
  updateDisplayName(userId: number, displayName: string): Promise<void>
  getPasswordChangedAt(userId: number): Promise<Date | null>
  countRecentAttempts(key: string, windowMs: number): Promise<number>
  recordAttempt(key: string, windowMs: number): Promise<void>
  removeHouseholdMember(householdId: number, userId: number): Promise<void>
  revokeUserSession(userId: number): Promise<void>
  clearSessionRevocation(userId: number): Promise<void>
  isSessionRevoked(userId: number): Promise<boolean>
  transferHouseholdOwnership(householdId: number, fromUserId: number, toUserId: number): Promise<void>
  deleteUser(userId: number, deleteHouseholdId: number | null): Promise<void>
}

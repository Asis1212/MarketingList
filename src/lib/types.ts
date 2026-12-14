export type ProductStatus = 'pending' | 'in_cart' | 'unavailable'

export interface Category {
  id: number
  name: string
  icon: string
  sortOrder: number
}

export interface Product {
  id: number
  name: string
  categoryId: number | null
  quantity: number
  status: ProductStatus
  carriedOver: boolean
  addedBy: string | null
  createdAt: Date
  updatedAt: Date
}

export interface Purchase {
  id: number
  purchasedAt: Date
  totalItems: number
  totalAmount: number | null
  store: string | null
  completedBy: string
}

export interface PurchaseItem {
  id: number
  purchaseId: number
  productName: string
  categoryName: string | null
  quantity: number
  unitPrice: number | null
}

export interface PurchaseWithItems extends Purchase {
  items: PurchaseItem[]
}

export interface ProductSuggestion {
  name: string
  categoryId: number | null
  categoryName: string | null
  lastUnitPrice: number | null
}

export interface MonthlySpending {
  month: string
  total: number
}

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export interface User {
  id: number
  email: string
  displayName: string
  createdAt: Date
}

export interface Household {
  id: number
  name: string | null
  createdAt: Date
}

export interface HouseholdMember {
  id: number
  householdId: number
  userId: number
  role: 'owner' | 'member'
  joinedAt: Date
  user: { displayName: string; email: string }
}

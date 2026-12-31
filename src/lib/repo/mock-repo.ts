import type { ShoppingRepository, AuthRepository } from './types'
import type {
  Category,
  Product,
  Purchase,
  PurchaseItem,
  PurchaseWithItems,
  ProductSuggestion,
  MonthlySpending,
  User,
  Household,
  HouseholdMember,
} from '@/lib/types'
import type { CompletePurchaseInput } from '@/lib/validations'
import { SEED_CATEGORIES } from '@/lib/seed-data'

const PAGE_SIZE = 20

function makeCategories(): Category[] {
  return SEED_CATEGORIES.map((c, i) => ({
    id: i + 1,
    name: c.name,
    icon: c.icon,
    sortOrder: c.sortOrder,
  }))
}

function daysAgo(d: number): Date {
  return new Date(Date.now() - d * 86400_000)
}

function makeCatId(cats: Category[], name: string): number | null {
  return cats.find((c) => c.name === name)?.id ?? null
}

function makeProducts(cats: Category[]): Product[] {
  let id = 1
  return [
    {
      id: id++, name: 'חלב 3%', categoryId: makeCatId(cats, 'מוצרי חלב וביצים'),
      quantity: 2, status: 'pending', carriedOver: false, addedBy: 'אלעד',
      createdAt: daysAgo(1), updatedAt: daysAgo(1),
    },
    {
      id: id++, name: 'לחם אחיד', categoryId: makeCatId(cats, 'לחם ומאפים'),
      quantity: 1, status: 'in_cart', carriedOver: false, addedBy: 'שירה',
      createdAt: daysAgo(1), updatedAt: daysAgo(0),
    },
    {
      id: id++, name: 'עגבניות', categoryId: makeCatId(cats, 'פירות וירקות'),
      quantity: 1, status: 'pending', carriedOver: false, addedBy: 'אלעד',
      createdAt: daysAgo(2), updatedAt: daysAgo(2),
    },
    {
      id: id++, name: 'ביצים L', categoryId: makeCatId(cats, 'מוצרי חלב וביצים'),
      quantity: 1, status: 'in_cart', carriedOver: false, addedBy: 'שירה',
      createdAt: daysAgo(2), updatedAt: daysAgo(0),
    },
    {
      id: id++, name: 'אבקת כביסה', categoryId: makeCatId(cats, 'ניקיון ובית'),
      quantity: 1, status: 'unavailable', carriedOver: true, addedBy: 'אלעד',
      createdAt: daysAgo(7), updatedAt: daysAgo(1),
    },
    {
      id: id++, name: 'שמן זית', categoryId: makeCatId(cats, 'תבלינים ואפייה'),
      quantity: 1, status: 'pending', carriedOver: false, addedBy: 'שירה',
      createdAt: daysAgo(3), updatedAt: daysAgo(3),
    },
    {
      id: id++, name: 'פסטה ספגטי', categoryId: makeCatId(cats, 'פסטה, אורז ודגנים'),
      quantity: 2, status: 'pending', carriedOver: false, addedBy: 'אלעד',
      createdAt: daysAgo(3), updatedAt: daysAgo(3),
    },
    {
      id: id++, name: 'גבינה צהובה', categoryId: makeCatId(cats, 'נקניקים ומעדניה'),
      quantity: 1, status: 'pending', carriedOver: false, addedBy: 'שירה',
      createdAt: daysAgo(1), updatedAt: daysAgo(1),
    },
    {
      id: id++, name: 'מיץ תפוזים', categoryId: makeCatId(cats, 'משקאות'),
      quantity: 1, status: 'pending', carriedOver: false, addedBy: 'אלעד',
      createdAt: daysAgo(1), updatedAt: daysAgo(1),
    },
    {
      id: id++, name: 'שוקולד מריר', categoryId: makeCatId(cats, 'חטיפים ומתוקים'),
      quantity: 2, status: 'pending', carriedOver: false, addedBy: 'שירה',
      createdAt: daysAgo(0), updatedAt: daysAgo(0),
    },
    {
      id: id++, name: 'קפה עלית', categoryId: makeCatId(cats, 'קפה ותה'),
      quantity: 1, status: 'pending', carriedOver: false, addedBy: 'אלעד',
      createdAt: daysAgo(5), updatedAt: daysAgo(5),
    },
    {
      id: id++, name: 'שמפו', categoryId: makeCatId(cats, 'טואלטיקה והיגיינה'),
      quantity: 1, status: 'pending', carriedOver: false, addedBy: 'שירה',
      createdAt: daysAgo(4), updatedAt: daysAgo(4),
    },
  ]
}

type SeedPurchaseItem = {
  productName: string
  categoryName: string
  quantity: number
  unitPrice: number | null
}

function makePurchases(): { purchases: Purchase[]; items: PurchaseItem[] } {
  const purchases: Purchase[] = []
  const items: PurchaseItem[] = []
  let purchaseId = 1
  let itemId = 1

  function add(
    daysBack: number,
    store: string,
    total: number,
    completedBy: string,
    rows: SeedPurchaseItem[]
  ) {
    purchases.push({
      id: purchaseId,
      purchasedAt: daysAgo(daysBack),
      totalItems: rows.reduce((s, r) => s + r.quantity, 0),
      totalAmount: total,
      store,
      completedBy,
    })
    for (const row of rows) {
      items.push({
        id: itemId++,
        purchaseId,
        productName: row.productName,
        categoryName: row.categoryName,
        quantity: row.quantity,
        unitPrice: row.unitPrice,
      })
    }
    purchaseId++
  }

  add(7, 'שופרסל', 185.5, 'אלעד', [
    { productName: 'חלב 3%', categoryName: 'מוצרי חלב וביצים', quantity: 2, unitPrice: 6.9 },
    { productName: 'לחם אחיד', categoryName: 'לחם ומאפים', quantity: 1, unitPrice: 7.9 },
    { productName: 'ביצים L', categoryName: 'מוצרי חלב וביצים', quantity: 1, unitPrice: 15.9 },
    { productName: 'עגבניות', categoryName: 'פירות וירקות', quantity: 1, unitPrice: 12.5 },
    { productName: 'פסטה ספגטי', categoryName: 'פסטה, אורז ודגנים', quantity: 2, unitPrice: 5.9 },
    { productName: 'שמן זית', categoryName: 'תבלינים ואפייה', quantity: 1, unitPrice: 29.9 },
  ])
  add(14, 'רמי לוי', 220.0, 'שירה', [
    { productName: 'חלב 3%', categoryName: 'מוצרי חלב וביצים', quantity: 3, unitPrice: 6.9 },
    { productName: 'גבינה צהובה', categoryName: 'נקניקים ומעדניה', quantity: 1, unitPrice: 32.9 },
    { productName: 'שוקולד מריר', categoryName: 'חטיפים ומתוקים', quantity: 2, unitPrice: 12.9 },
    { productName: 'קפה עלית', categoryName: 'קפה ותה', quantity: 1, unitPrice: 45.9 },
    { productName: 'שמפו', categoryName: 'טואלטיקה והיגיינה', quantity: 1, unitPrice: 22.9 },
    { productName: 'אבקת כביסה', categoryName: 'ניקיון ובית', quantity: 1, unitPrice: 35.9 },
  ])
  add(21, 'ביג', 95.0, 'אלעד', [
    { productName: 'מיץ תפוזים', categoryName: 'משקאות', quantity: 2, unitPrice: 12.9 },
    { productName: 'עגבניות', categoryName: 'פירות וירקות', quantity: 2, unitPrice: 11.0 },
    { productName: 'לחם אחיד', categoryName: 'לחם ומאפים', quantity: 1, unitPrice: 7.9 },
    { productName: 'ביצים L', categoryName: 'מוצרי חלב וביצים', quantity: 1, unitPrice: 14.9 },
  ])

  return { purchases, items }
}

export class MockRepository implements ShoppingRepository {
  private categories: Category[]
  private products: Product[]
  private purchasesStore: Purchase[]
  private purchaseItemsStore: PurchaseItem[]
  private nextProductId: number
  private nextPurchaseId: number
  private nextPurchaseItemId: number
  private mutationCounter: number

  constructor() {
    this.categories = makeCategories()
    this.products = makeProducts(this.categories)
    const { purchases, items } = makePurchases()
    this.purchasesStore = purchases
    this.purchaseItemsStore = items
    this.nextProductId = this.products.length + 1
    this.nextPurchaseId = this.purchasesStore.length + 1
    this.nextPurchaseItemId = this.purchaseItemsStore.length + 1
    this.mutationCounter = 0
  }

  private findProduct(id: number): Product {
    const p = this.products.find((x) => x.id === id)
    if (!p) throw new Error(`Product ${id} not found`)
    return p
  }

  async getList(_householdId: number): Promise<Product[]> {
    return this.products.map((p) => ({ ...p }))
  }

  async getCategories(): Promise<Category[]> {
    return [...this.categories].sort((a, b) => a.sortOrder - b.sortOrder)
  }

  async addProduct(params: {
    householdId: number
    name: string
    categoryId: number | null
    quantity: number
    addedBy: string | null
    addedById: number | null
  }): Promise<Product> {
    const existing = this.products.find(
      (p) => p.name.toLowerCase() === params.name.toLowerCase()
    )
    if (existing) {
      existing.quantity += params.quantity
      existing.updatedAt = new Date()
      this.mutationCounter++
      return { ...existing }
    }
    const product: Product = {
      id: this.nextProductId++,
      name: params.name,
      categoryId: params.categoryId,
      quantity: params.quantity,
      status: 'pending',
      carriedOver: false,
      addedBy: params.addedBy,
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    this.products.push(product)
    this.mutationCounter++
    return { ...product }
  }

  async updateProduct(params: {
    householdId: number
    id: number
    name?: string
    categoryId?: number | null
    quantity?: number
  }): Promise<Product> {
    const product = this.findProduct(params.id)
    if (params.name !== undefined) product.name = params.name
    if (params.categoryId !== undefined) product.categoryId = params.categoryId
    if (params.quantity !== undefined) product.quantity = params.quantity
    product.updatedAt = new Date()
    this.mutationCounter++
    return { ...product }
  }

  async deleteProduct(_householdId: number, id: number): Promise<void> {
    const idx = this.products.findIndex((p) => p.id === id)
    if (idx === -1) throw new Error(`Product ${id} not found`)
    this.products.splice(idx, 1)
    this.mutationCounter++
  }

  async setInCart(_householdId: number, id: number, value: boolean): Promise<Product> {
    const product = this.findProduct(id)
    product.status = value ? 'in_cart' : 'pending'
    product.updatedAt = new Date()
    this.mutationCounter++
    return { ...product }
  }

  async setUnavailable(_householdId: number, id: number, value: boolean): Promise<Product> {
    const product = this.findProduct(id)
    product.status = value ? 'unavailable' : 'pending'
    product.updatedAt = new Date()
    this.mutationCounter++
    return { ...product }
  }

  async clearCart(householdId: number): Promise<void> {
    for (const p of this.products) {
      if (p.status === 'in_cart') {
        p.status = 'pending'
        p.updatedAt = new Date()
      }
    }
    void householdId
    this.mutationCounter++
  }

  async completePurchase(
    params: CompletePurchaseInput & { householdId: number; completedBy: string; completedById: number }
  ): Promise<Purchase> {
    const cartItems = this.products.filter((p) => p.status === 'in_cart')
    if (cartItems.length === 0) {
      throw new Error('אין פריטים בעגלה')
    }

    const priceMap = new Map(
      (params.prices ?? []).map((p) => [p.productId, p.unitPrice])
    )

    const purchase: Purchase = {
      id: this.nextPurchaseId++,
      purchasedAt: new Date(),
      totalItems: cartItems.reduce((s, p) => s + p.quantity, 0),
      totalAmount: params.totalAmount ?? null,
      store: params.store ?? null,
      completedBy: params.completedBy,
    }
    this.purchasesStore.unshift(purchase)

    for (const product of cartItems) {
      const categoryName =
        this.categories.find((c) => c.id === product.categoryId)?.name ?? null
      this.purchaseItemsStore.push({
        id: this.nextPurchaseItemId++,
        purchaseId: purchase.id,
        productName: product.name,
        categoryName,
        quantity: product.quantity,
        unitPrice: priceMap.get(product.id) ?? null,
      })
    }

    for (const item of cartItems) {
      const idx = this.products.findIndex((p) => p.id === item.id)
      if (idx !== -1) this.products.splice(idx, 1)
    }

    for (const product of this.products) {
      if (product.status === 'unavailable') {
        product.status = 'pending'
        product.carriedOver = true
        product.updatedAt = new Date()
      }
    }
    this.mutationCounter++
    return { ...purchase }
  }

  async getPurchaseHistory(params: {
    householdId: number
    page: number
  }): Promise<{ purchases: Purchase[]; totalPages: number }> {
    const sorted = [...this.purchasesStore].sort(
      (a, b) => b.purchasedAt.getTime() - a.purchasedAt.getTime()
    )
    const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
    const start = (params.page - 1) * PAGE_SIZE
    return {
      purchases: sorted.slice(start, start + PAGE_SIZE).map((p) => ({ ...p })),
      totalPages,
    }
  }

  async getPurchaseById(_householdId: number, id: number): Promise<PurchaseWithItems | null> {
    const purchase = this.purchasesStore.find((p) => p.id === id)
    if (!purchase) return null
    const items = this.purchaseItemsStore
      .filter((i) => i.purchaseId === id)
      .map((i) => ({ ...i }))
    return { ...purchase, items }
  }

  async copyPurchaseToList(_householdId: number, id: number, addedBy: string | null, _addedById: number | null): Promise<void> {
    const purchase = this.purchasesStore.find((p) => p.id === id)
    if (!purchase) throw new Error(`Purchase ${id} not found`)
    const items = this.purchaseItemsStore.filter((i) => i.purchaseId === id)
    for (const item of items) {
      const existing = this.products.find(
        (p) => p.name.toLowerCase() === item.productName.toLowerCase()
      )
      if (existing) {
        existing.quantity += item.quantity
        existing.updatedAt = new Date()
      } else {
        const categoryId =
          this.categories.find((c) => c.name === item.categoryName)?.id ?? null
        this.products.push({
          id: this.nextProductId++,
          name: item.productName,
          categoryId,
          quantity: item.quantity,
          status: 'pending',
          carriedOver: false,
          addedBy,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      }
    }
  }

  async getProductSuggestions(_householdId: number, query: string): Promise<ProductSuggestion[]> {
    if (!query) return []
    const lower = query.toLowerCase()
    const names = new Map<
      string,
      { categoryName: string | null; unitPrice: number | null; purchasedAt: Date }
    >()

    for (const item of this.purchaseItemsStore) {
      if (!item.productName.toLowerCase().includes(lower)) continue
      const purchase = this.purchasesStore.find((p) => p.id === item.purchaseId)
      if (!purchase) continue
      const existing = names.get(item.productName)
      if (!existing || purchase.purchasedAt > existing.purchasedAt) {
        names.set(item.productName, {
          categoryName: item.categoryName,
          unitPrice: item.unitPrice,
          purchasedAt: purchase.purchasedAt,
        })
      }
    }

    return Array.from(names.entries()).map(([name, data]) => {
      const category = this.categories.find((c) => c.name === data.categoryName)
      return {
        name,
        categoryId: category?.id ?? null,
        categoryName: data.categoryName,
        lastUnitPrice: data.unitPrice,
      }
    })
  }

  async updatePurchase(params: {
    householdId: number
    id: number
    store?: string | null
    totalAmount?: number | null
    itemPrices?: { purchaseItemId: number; unitPrice: number | null }[]
  }): Promise<PurchaseWithItems> {
    const purchase = this.purchasesStore.find((p) => p.id === params.id)
    if (!purchase) throw new Error(`Purchase ${params.id} not found`)
    if (params.store !== undefined) purchase.store = params.store
    if (params.totalAmount !== undefined) purchase.totalAmount = params.totalAmount
    if (params.itemPrices) {
      for (const { purchaseItemId, unitPrice } of params.itemPrices) {
        const item = this.purchaseItemsStore.find((i) => i.id === purchaseItemId)
        if (item) item.unitPrice = unitPrice
      }
    }
    this.mutationCounter++
    const items = this.purchaseItemsStore
      .filter((i) => i.purchaseId === params.id)
      .map((i) => ({ ...i }))
    return { ...purchase, items }
  }

  async deletePurchase(_householdId: number, id: number): Promise<void> {
    const idx = this.purchasesStore.findIndex((p) => p.id === id)
    if (idx === -1) throw new Error(`Purchase ${id} not found`)
    this.purchasesStore.splice(idx, 1)
    this.purchaseItemsStore = this.purchaseItemsStore.filter((i) => i.purchaseId !== id)
    this.mutationCounter++
  }

  async getListVersion(_householdId: number): Promise<string> {    return String(this.mutationCounter)
  }

  async getSpendingSummary(params: {
    householdId: number
    months: number
  }): Promise<MonthlySpending[]> {
    const cutoff = new Date()
    cutoff.setMonth(cutoff.getMonth() - params.months)

    const byMonth = new Map<string, number>()
    for (const purchase of this.purchasesStore) {
      if (purchase.purchasedAt < cutoff) continue
      if (purchase.totalAmount === null) continue
      const key = purchase.purchasedAt.toISOString().slice(0, 7)
      byMonth.set(key, (byMonth.get(key) ?? 0) + purchase.totalAmount)
    }

    return Array.from(byMonth.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, total]) => ({ month, total }))
  }
}

type MockUser = User & { passwordHash: string; passwordChangedAt: Date | null }

export class MockAuthRepository implements AuthRepository {
  private users: MockUser[] = []
  private households: Household[] = []
  private members: HouseholdMember[] = []
  private invites: { id: number; householdId: number; createdBy: number; code: string; expiresAt: Date; usedBy: number | null }[] = []
  private attempts: { key: string; attemptedAt: Date }[] = []
  private revokedSessions: Set<number> = new Set()
  private nextUserId = 1
  private nextHouseholdId = 1
  private nextMemberId = 1
  private nextInviteId = 1

  async createUser(params: { email: string; passwordHash: string; displayName: string }): Promise<User> {
    const user: MockUser = {
      id: this.nextUserId++,
      email: params.email,
      passwordHash: params.passwordHash,
      displayName: params.displayName,
      createdAt: new Date(),
      passwordChangedAt: null,
    }
    this.users.push(user)
    return { id: user.id, email: user.email, displayName: user.displayName, createdAt: user.createdAt }
  }

  async getUserByEmail(email: string): Promise<(User & { passwordHash: string }) | null> {
    return this.users.find((u) => u.email === email) ?? null
  }

  async getUserById(userId: number): Promise<(User & { passwordHash: string }) | null> {
    return this.users.find((u) => u.id === userId) ?? null
  }

  async createHousehold(name?: string): Promise<Household> {
    const household: Household = {
      id: this.nextHouseholdId++,
      name: name ?? null,
      createdAt: new Date(),
    }
    this.households.push(household)
    return household
  }

  async addHouseholdMember(params: { householdId: number; userId: number; role: 'owner' | 'member' }): Promise<void> {
    const user = this.users.find((u) => u.id === params.userId)
    this.members.push({
      id: this.nextMemberId++,
      householdId: params.householdId,
      userId: params.userId,
      role: params.role,
      joinedAt: new Date(),
      user: { displayName: user?.displayName ?? '', email: user?.email ?? '' },
    })
  }

  async getHouseholdById(id: number): Promise<Household | null> {
    return this.households.find((h) => h.id === id) ?? null
  }

  async getHouseholdMembers(householdId: number): Promise<HouseholdMember[]> {
    return this.members.filter((m) => m.householdId === householdId)
  }

  async createInvite(params: { householdId: number; createdBy: number; code: string; expiresAt: Date }): Promise<void> {
    this.invites.push({ id: this.nextInviteId++, ...params, usedBy: null })
  }

  async redeemInvite(params: { code: string; usedBy: number }): Promise<{ householdId: number } | { error: 'not_found' | 'expired' | 'already_used' }> {
    const invite = this.invites.find((i) => i.code === params.code)
    if (!invite) return { error: 'not_found' }
    if (invite.usedBy !== null) return { error: 'already_used' }
    if (invite.expiresAt <= new Date()) return { error: 'expired' }
    invite.usedBy = params.usedBy
    return { householdId: invite.householdId }
  }

  async getUserHouseholdId(userId: number): Promise<number | null> {
    return this.members.find((m) => m.userId === userId)?.householdId ?? null
  }

  async updatePassword(userId: number, passwordHash: string): Promise<void> {
    const user = this.users.find((u) => u.id === userId)
    if (!user) throw new Error(`User ${userId} not found`)
    user.passwordHash = passwordHash
    user.passwordChangedAt = new Date()
  }

  async updateDisplayName(userId: number, displayName: string): Promise<void> {
    const user = this.users.find((u) => u.id === userId)
    if (!user) throw new Error(`User ${userId} not found`)
    user.displayName = displayName
    // Keep HouseholdMember denormalised display name in sync
    for (const m of this.members) {
      if (m.userId === userId) m.user.displayName = displayName
    }
  }

  async getPasswordChangedAt(userId: number): Promise<Date | null> {
    return this.users.find((u) => u.id === userId)?.passwordChangedAt ?? null
  }

  async countRecentAttempts(key: string, windowMs: number): Promise<number> {
    const since = new Date(Date.now() - windowMs)
    return this.attempts.filter((a) => a.key === key && a.attemptedAt >= since).length
  }

  async recordAttempt(key: string, windowMs: number): Promise<void> {
    const cutoff = new Date(Date.now() - windowMs)
    this.attempts = this.attempts.filter((a) => !(a.key === key && a.attemptedAt < cutoff))
    this.attempts.push({ key, attemptedAt: new Date() })
  }

  async removeHouseholdMember(householdId: number, userId: number): Promise<void> {
    this.members = this.members.filter(
      (m) => !(m.householdId === householdId && m.userId === userId)
    )
  }

  async revokeUserSession(userId: number): Promise<void> {
    this.revokedSessions.add(userId)
  }

  async clearSessionRevocation(userId: number): Promise<void> {
    this.revokedSessions.delete(userId)
  }

  async isSessionRevoked(userId: number): Promise<boolean> {
    return this.revokedSessions.has(userId)
  }

  async transferHouseholdOwnership(householdId: number, fromUserId: number, toUserId: number): Promise<void> {
    for (const m of this.members) {
      if (m.householdId !== householdId) continue
      if (m.userId === toUserId) m.role = 'owner'
      if (m.userId === fromUserId) m.role = 'member'
    }
  }

  async deleteUser(userId: number, deleteHouseholdId: number | null): Promise<void> {
    if (deleteHouseholdId !== null) {
      this.households = this.households.filter((h) => h.id !== deleteHouseholdId)
    }
    this.members = this.members.filter((m) => m.userId !== userId)
    this.revokedSessions.delete(userId)
    this.users = this.users.filter((u) => u.id !== userId)
  }
}

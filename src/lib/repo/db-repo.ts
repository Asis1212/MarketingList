import { eq, desc, sql, and, lt, or, isNotNull } from 'drizzle-orm'
import { db } from '@/db/index'
import { getTxDb } from '@/db/tx'
import {
  categories,
  products,
  purchases,
  purchaseItems,
  users,
  households,
  householdMembers,
  householdInvites,
  rateLimitAttempts,
  sessionRevocations,
} from '@/db/schema'
import type { ShoppingRepository, AuthRepository } from './types'
import type {
  Category,
  Product,
  Purchase,
  PurchaseWithItems,
  ProductSuggestion,
  MonthlySpending,
  User,
  Household,
  HouseholdMember,
} from '@/lib/types'
import type { CompletePurchaseInput } from '@/lib/validations'

const PAGE_SIZE = 20

function toCategory(row: typeof categories.$inferSelect): Category {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    sortOrder: row.sortOrder,
  }
}

function toProduct(row: typeof products.$inferSelect, addedByName?: string | null): Product {
  return {
    id: row.id,
    name: row.name,
    categoryId: row.categoryId,
    quantity: row.quantity,
    status: row.status,
    carriedOver: row.carriedOver,
    addedBy: addedByName !== undefined ? addedByName : row.addedBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function toPurchase(row: typeof purchases.$inferSelect, completedByName?: string): Purchase {
  return {
    id: row.id,
    purchasedAt: row.purchasedAt,
    totalItems: row.totalItems,
    totalAmount: row.totalAmount !== null ? Number(row.totalAmount) : null,
    store: row.store,
    completedBy: completedByName ?? row.completedBy,
  }
}

export class DbRepository implements ShoppingRepository {
  async getList(householdId: number): Promise<Product[]> {
    const rows = await db
      .select({
        product: products,
        addedByName: users.displayName,
      })
      .from(products)
      .leftJoin(users, eq(products.addedById, users.id))
      .where(eq(products.householdId, householdId))
      .orderBy(products.createdAt)
    return rows.map((r) => toProduct(r.product, r.addedByName ?? r.product.addedBy))
  }

  async getCategories(): Promise<Category[]> {
    const rows = await db
      .select()
      .from(categories)
      .orderBy(categories.sortOrder)
    return rows.map(toCategory)
  }

  async addProduct(params: {
    householdId: number
    name: string
    categoryId: number | null
    quantity: number
    addedBy: string | null
    addedById: number | null
  }): Promise<Product> {
    const existing = await db
      .select()
      .from(products)
      .where(
        and(
          eq(products.householdId, params.householdId),
          sql`lower(${products.name}) = lower(${params.name})`
        )
      )
      .limit(1)

    if (existing.length > 0) {
      const updated = await db
        .update(products)
        .set({
          quantity: sql`${products.quantity} + ${params.quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(products.id, existing[0].id),
            eq(products.householdId, params.householdId)
          )
        )
        .returning()
      return toProduct(updated[0])
    }

    const inserted = await db
      .insert(products)
      .values({
        householdId: params.householdId,
        name: params.name,
        categoryId: params.categoryId,
        quantity: params.quantity,
        addedBy: params.addedBy,
        addedById: params.addedById,
      })
      .returning()
    return toProduct(inserted[0], params.addedBy)
  }

  async updateProduct(params: {
    householdId: number
    id: number
    name?: string
    categoryId?: number | null
    quantity?: number
  }): Promise<Product> {
    const updates: Partial<typeof products.$inferInsert> = {
      updatedAt: new Date(),
    }
    if (params.name !== undefined) updates.name = params.name
    if (params.categoryId !== undefined) updates.categoryId = params.categoryId
    if (params.quantity !== undefined) updates.quantity = params.quantity

    const updated = await db
      .update(products)
      .set(updates)
      .where(
        and(
          eq(products.id, params.id),
          eq(products.householdId, params.householdId)
        )
      )
      .returning()
    if (!updated[0]) throw new Error(`Product ${params.id} not found`)
    return toProduct(updated[0])
  }

  async deleteProduct(householdId: number, id: number): Promise<void> {
    await db
      .delete(products)
      .where(and(eq(products.id, id), eq(products.householdId, householdId)))
  }

  async setInCart(householdId: number, id: number, value: boolean): Promise<Product> {
    const updated = await db
      .update(products)
      .set({ status: value ? 'in_cart' : 'pending', updatedAt: new Date() })
      .where(and(eq(products.id, id), eq(products.householdId, householdId)))
      .returning()
    if (!updated[0]) throw new Error(`Product ${id} not found`)
    return toProduct(updated[0])
  }

  async setUnavailable(householdId: number, id: number, value: boolean): Promise<Product> {
    const updated = await db
      .update(products)
      .set({ status: value ? 'unavailable' : 'pending', updatedAt: new Date() })
      .where(and(eq(products.id, id), eq(products.householdId, householdId)))
      .returning()
    if (!updated[0]) throw new Error(`Product ${id} not found`)
    return toProduct(updated[0])
  }

  async clearCart(householdId: number): Promise<void> {
    await db
      .update(products)
      .set({ status: 'pending', updatedAt: new Date() })
      .where(and(eq(products.householdId, householdId), eq(products.status, 'in_cart')))
  }

  async completePurchase(
    params: CompletePurchaseInput & { householdId: number; completedBy: string; completedById: number }
  ): Promise<Purchase> {
    const txDb = getTxDb()

    return await txDb.transaction(async (tx) => {
      const cartItems = await tx
        .select({
          product: products,
          categoryName: categories.name,
        })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(
          and(
            eq(products.householdId, params.householdId),
            eq(products.status, 'in_cart')
          )
        )

      if (cartItems.length === 0) {
        throw new Error('אין פריטים בעגלה')
      }

      const priceMap = new Map(
        (params.prices ?? []).map((p) => [p.productId, p.unitPrice])
      )

      const totalItems = cartItems.reduce((s, r) => s + r.product.quantity, 0)

      const [purchase] = await tx
        .insert(purchases)
        .values({
          householdId: params.householdId,
          totalItems,
          totalAmount: params.totalAmount != null ? String(params.totalAmount) : null,
          store: params.store ?? null,
          completedBy: params.completedBy,
          completedById: params.completedById,
        })
        .returning()

      await tx.insert(purchaseItems).values(
        cartItems.map((r) => ({
          purchaseId: purchase.id,
          productName: r.product.name,
          categoryName: r.categoryName ?? null,
          quantity: r.product.quantity,
          unitPrice:
            priceMap.get(r.product.id) != null
              ? String(priceMap.get(r.product.id))
              : null,
        }))
      )

      await tx
        .delete(products)
        .where(
          and(
            eq(products.householdId, params.householdId),
            eq(products.status, 'in_cart')
          )
        )

      await tx
        .update(products)
        .set({ status: 'pending', carriedOver: true, updatedAt: new Date() })
        .where(
          and(
            eq(products.householdId, params.householdId),
            eq(products.status, 'unavailable')
          )
        )

      return toPurchase(purchase)
    })
  }

  async getPurchaseHistory(params: {
    householdId: number
    page: number
  }): Promise<{ purchases: Purchase[]; totalPages: number }> {
    const offset = (params.page - 1) * PAGE_SIZE

    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(purchases)
      .where(eq(purchases.householdId, params.householdId))

    const rows = await db
      .select({
        purchase: purchases,
        completedByName: users.displayName,
      })
      .from(purchases)
      .leftJoin(users, eq(purchases.completedById, users.id))
      .where(eq(purchases.householdId, params.householdId))
      .orderBy(desc(purchases.purchasedAt))
      .limit(PAGE_SIZE)
      .offset(offset)

    const totalPages = Math.max(1, Math.ceil((countRow?.count ?? 0) / PAGE_SIZE))
    return {
      purchases: rows.map((r) => toPurchase(r.purchase, r.completedByName ?? undefined)),
      totalPages,
    }
  }

  async getPurchaseById(householdId: number, id: number): Promise<PurchaseWithItems | null> {
    const [row] = await db
      .select({
        purchase: purchases,
        completedByName: users.displayName,
      })
      .from(purchases)
      .leftJoin(users, eq(purchases.completedById, users.id))
      .where(and(eq(purchases.id, id), eq(purchases.householdId, householdId)))
      .limit(1)

    if (!row) return null

    const items = await db
      .select()
      .from(purchaseItems)
      .where(eq(purchaseItems.purchaseId, id))

    return {
      ...toPurchase(row.purchase, row.completedByName ?? undefined),
      items: items.map((i) => ({
        id: i.id,
        purchaseId: i.purchaseId,
        productName: i.productName,
        categoryName: i.categoryName,
        quantity: i.quantity,
        unitPrice: i.unitPrice !== null ? Number(i.unitPrice) : null,
      })),
    }
  }

  async copyPurchaseToList(
    householdId: number,
    id: number,
    addedBy: string | null,
    addedById: number | null
  ): Promise<void> {
    const [purchase] = await db
      .select({ id: purchases.id })
      .from(purchases)
      .where(and(eq(purchases.id, id), eq(purchases.householdId, householdId)))
      .limit(1)

    if (!purchase) throw new Error(`Purchase ${id} not found`)

    const items = await db
      .select()
      .from(purchaseItems)
      .where(eq(purchaseItems.purchaseId, id))

    for (const item of items) {
      const existing = await db
        .select()
        .from(products)
        .where(
          and(
            eq(products.householdId, householdId),
            sql`lower(${products.name}) = lower(${item.productName})`
          )
        )
        .limit(1)

      if (existing.length > 0) {
        await db
          .update(products)
          .set({
            quantity: sql`${products.quantity} + ${item.quantity}`,
            updatedAt: new Date(),
          })
          .where(eq(products.id, existing[0].id))
      } else {
        const cat = await db
          .select({ id: categories.id })
          .from(categories)
          .where(eq(categories.name, item.categoryName ?? ''))
          .limit(1)

        await db.insert(products).values({
          householdId,
          name: item.productName,
          categoryId: cat[0]?.id ?? null,
          quantity: item.quantity,
          addedBy,
          addedById,
        })
      }
    }
  }

  async updatePurchase(params: {
    householdId: number
    id: number
    store?: string | null
    totalAmount?: number | null
    itemPrices?: { purchaseItemId: number; unitPrice: number | null }[]
  }): Promise<PurchaseWithItems> {
    const txDb = getTxDb()
    return await txDb.transaction(async (tx) => {
      const purchaseUpdates: Partial<typeof purchases.$inferInsert> = {}
      if (params.store !== undefined) purchaseUpdates.store = params.store
      if (params.totalAmount !== undefined) {
        purchaseUpdates.totalAmount = params.totalAmount !== null ? String(params.totalAmount) : null
      }

      if (Object.keys(purchaseUpdates).length > 0) {
        const updated = await tx
          .update(purchases)
          .set(purchaseUpdates)
          .where(and(eq(purchases.id, params.id), eq(purchases.householdId, params.householdId)))
          .returning()
        if (!updated[0]) throw new Error(`Purchase ${params.id} not found`)
      }

      if (params.itemPrices && params.itemPrices.length > 0) {
        for (const { purchaseItemId, unitPrice } of params.itemPrices) {
          await tx
            .update(purchaseItems)
            .set({ unitPrice: unitPrice !== null ? String(unitPrice) : null })
            .where(eq(purchaseItems.id, purchaseItemId))
        }
      }

      const [purchase] = await tx
        .select()
        .from(purchases)
        .where(and(eq(purchases.id, params.id), eq(purchases.householdId, params.householdId)))
        .limit(1)
      if (!purchase) throw new Error(`Purchase ${params.id} not found`)

      const items = await tx
        .select()
        .from(purchaseItems)
        .where(eq(purchaseItems.purchaseId, params.id))

      return {
        ...toPurchase(purchase),
        items: items.map((i) => ({
          id: i.id,
          purchaseId: i.purchaseId,
          productName: i.productName,
          categoryName: i.categoryName,
          quantity: i.quantity,
          unitPrice: i.unitPrice !== null ? Number(i.unitPrice) : null,
        })),
      }
    })
  }

  async deletePurchase(householdId: number, id: number): Promise<void> {
    const deleted = await db
      .delete(purchases)
      .where(and(eq(purchases.id, id), eq(purchases.householdId, householdId)))
      .returning({ id: purchases.id })
    if (!deleted[0]) throw new Error(`Purchase ${id} not found`)
  }

  async getListVersion(householdId: number): Promise<string> {
    const [row] = await db
      .select({ maxUpdatedAt: sql<string>`max(${products.updatedAt})::text` })
      .from(products)
      .where(eq(products.householdId, householdId))
    return row?.maxUpdatedAt ?? '0'
  }

  async getProductSuggestions(householdId: number, query: string): Promise<ProductSuggestion[]> {
    if (!query) return []

    const rows = await db.execute(sql`
      SELECT DISTINCT ON (pi.product_name)
        pi.product_name   AS name,
        pi.category_name,
        pi.unit_price,
        c.id              AS category_id
      FROM shopping.purchase_items pi
      JOIN shopping.purchases p ON p.id = pi.purchase_id
      LEFT JOIN shopping.categories c ON c.name = pi.category_name
      WHERE pi.product_name ILIKE ${`%${query}%`}
        AND p.household_id = ${householdId}
      ORDER BY pi.product_name, p.purchased_at DESC
      LIMIT 10
    `)

    return (rows.rows as unknown as Array<{
      name: string
      category_name: string | null
      unit_price: string | null
      category_id: number | null
    }>).map((r) => ({
      name: r.name,
      categoryId: r.category_id,
      categoryName: r.category_name,
      lastUnitPrice: r.unit_price !== null ? Number(r.unit_price) : null,
    }))
  }

  async getSpendingSummary(params: {
    householdId: number
    months: number
  }): Promise<MonthlySpending[]> {
    const rows = await db.execute(sql`
      SELECT
        to_char(purchased_at AT TIME ZONE 'Asia/Jerusalem', 'YYYY-MM') AS month,
        SUM(total_amount)::numeric(10,2) AS total
      FROM shopping.purchases
      WHERE household_id = ${params.householdId}
        AND purchased_at >= now() - (${params.months} || ' months')::interval
        AND total_amount IS NOT NULL
      GROUP BY month
      ORDER BY month
    `)

    return (rows.rows as unknown as Array<{ month: string; total: string }>).map((r) => ({
      month: r.month,
      total: Number(r.total),
    }))
  }
}

export class DbAuthRepository implements AuthRepository {
  async createUser(params: {
    email: string
    passwordHash: string
    displayName: string
  }): Promise<User> {
    const [row] = await db
      .insert(users)
      .values({
        email: params.email,
        passwordHash: params.passwordHash,
        displayName: params.displayName,
      })
      .returning()
    return { id: row.id, email: row.email, displayName: row.displayName, createdAt: row.createdAt }
  }

  async getUserByEmail(email: string): Promise<(User & { passwordHash: string }) | null> {
    const [row] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1)
    if (!row) return null
    return {
      id: row.id,
      email: row.email,
      displayName: row.displayName,
      createdAt: row.createdAt,
      passwordHash: row.passwordHash,
    }
  }

  async getUserById(userId: number): Promise<(User & { passwordHash: string }) | null> {
    const [row] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)
    if (!row) return null
    return {
      id: row.id,
      email: row.email,
      displayName: row.displayName,
      createdAt: row.createdAt,
      passwordHash: row.passwordHash,
    }
  }

  async createHousehold(name?: string): Promise<Household> {
    const [row] = await db
      .insert(households)
      .values({ name: name ?? null })
      .returning()
    return { id: row.id, name: row.name, createdAt: row.createdAt }
  }

  async addHouseholdMember(params: {
    householdId: number
    userId: number
    role: 'owner' | 'member'
  }): Promise<void> {
    await db.insert(householdMembers).values({
      householdId: params.householdId,
      userId: params.userId,
      role: params.role,
    })
  }

  async getHouseholdById(id: number): Promise<Household | null> {
    const [row] = await db
      .select()
      .from(households)
      .where(eq(households.id, id))
      .limit(1)
    if (!row) return null
    return { id: row.id, name: row.name, createdAt: row.createdAt }
  }

  async getHouseholdMembers(householdId: number): Promise<HouseholdMember[]> {
    const rows = await db
      .select({
        id: householdMembers.id,
        householdId: householdMembers.householdId,
        userId: householdMembers.userId,
        role: householdMembers.role,
        joinedAt: householdMembers.joinedAt,
        displayName: users.displayName,
        email: users.email,
      })
      .from(householdMembers)
      .innerJoin(users, eq(householdMembers.userId, users.id))
      .where(eq(householdMembers.householdId, householdId))

    return rows.map((r) => ({
      id: r.id,
      householdId: r.householdId,
      userId: r.userId,
      role: r.role as 'owner' | 'member',
      joinedAt: r.joinedAt,
      user: { displayName: r.displayName, email: r.email },
    }))
  }

  async createInvite(params: {
    householdId: number
    createdBy: number
    code: string
    expiresAt: Date
  }): Promise<void> {
    // Lazy GC: remove expired and already-used codes for this household before inserting
    await db
      .delete(householdInvites)
      .where(
        and(
          eq(householdInvites.householdId, params.householdId),
          or(
            lt(householdInvites.expiresAt, new Date()),
            isNotNull(householdInvites.usedBy)
          )
        )
      )
    await db.insert(householdInvites).values({
      householdId: params.householdId,
      code: params.code,
      createdBy: params.createdBy,
      expiresAt: params.expiresAt,
    })
  }

  async redeemInvite(params: {
    code: string
    usedBy: number
  }): Promise<{ householdId: number } | { error: 'not_found' | 'expired' | 'already_used' }> {
    const [invite] = await db
      .select()
      .from(householdInvites)
      .where(eq(householdInvites.code, params.code))
      .limit(1)

    if (!invite) return { error: 'not_found' }
    if (invite.usedBy !== null) return { error: 'already_used' }
    if (invite.expiresAt < new Date()) return { error: 'expired' }

    await db
      .update(householdInvites)
      .set({ usedBy: params.usedBy })
      .where(eq(householdInvites.id, invite.id))

    return { householdId: invite.householdId }
  }

  async getUserHouseholdId(userId: number): Promise<number | null> {
    const [row] = await db
      .select({ householdId: householdMembers.householdId })
      .from(householdMembers)
      .where(eq(householdMembers.userId, userId))
      .limit(1)
    return row?.householdId ?? null
  }

  async updatePassword(userId: number, passwordHash: string): Promise<void> {
    await db
      .update(users)
      .set({ passwordHash, passwordChangedAt: new Date() })
      .where(eq(users.id, userId))
  }

  async updateDisplayName(userId: number, displayName: string): Promise<void> {
    await db
      .update(users)
      .set({ displayName })
      .where(eq(users.id, userId))
  }

  async getPasswordChangedAt(userId: number): Promise<Date | null> {
    const [row] = await db
      .select({ passwordChangedAt: users.passwordChangedAt })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)
    return row?.passwordChangedAt ?? null
  }

  async countRecentAttempts(key: string, windowMs: number): Promise<number> {
    const since = new Date(Date.now() - windowMs)
    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(rateLimitAttempts)
      .where(
        and(
          eq(rateLimitAttempts.key, key),
          sql`${rateLimitAttempts.attemptedAt} >= ${since.toISOString()}`
        )
      )
    return row?.count ?? 0
  }

  async recordAttempt(key: string, windowMs: number): Promise<void> {
    const cutoff = new Date(Date.now() - windowMs)
    // Lazy GC: remove expired rows for this key before inserting
    await db
      .delete(rateLimitAttempts)
      .where(
        and(
          eq(rateLimitAttempts.key, key),
          lt(rateLimitAttempts.attemptedAt, cutoff)
        )
      )
    await db.insert(rateLimitAttempts).values({ key })
  }

  async removeHouseholdMember(householdId: number, userId: number): Promise<void> {
    await db
      .delete(householdMembers)
      .where(
        and(
          eq(householdMembers.householdId, householdId),
          eq(householdMembers.userId, userId)
        )
      )
  }

  async revokeUserSession(userId: number): Promise<void> {
    await db
      .insert(sessionRevocations)
      .values({ userId })
      .onConflictDoUpdate({ target: sessionRevocations.userId, set: { revokedAt: new Date() } })
  }

  async clearSessionRevocation(userId: number): Promise<void> {
    await db.delete(sessionRevocations).where(eq(sessionRevocations.userId, userId))
  }

  async isSessionRevoked(userId: number): Promise<boolean> {
    const [row] = await db
      .select({ userId: sessionRevocations.userId })
      .from(sessionRevocations)
      .where(eq(sessionRevocations.userId, userId))
      .limit(1)
    return !!row
  }

  async transferHouseholdOwnership(householdId: number, fromUserId: number, toUserId: number): Promise<void> {
    await db
      .update(householdMembers)
      .set({ role: 'owner' })
      .where(and(eq(householdMembers.householdId, householdId), eq(householdMembers.userId, toUserId)))
    await db
      .update(householdMembers)
      .set({ role: 'member' })
      .where(and(eq(householdMembers.householdId, householdId), eq(householdMembers.userId, fromUserId)))
  }

  async deleteUser(userId: number, deleteHouseholdId: number | null): Promise<void> {
    if (deleteHouseholdId !== null) {
      await db.delete(households).where(eq(households.id, deleteHouseholdId))
    }
    await db.delete(users).where(eq(users.id, userId))
  }
}

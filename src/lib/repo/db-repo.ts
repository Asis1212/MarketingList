import { eq, ilike, desc, sql, and } from 'drizzle-orm'
import { db } from '@/db/index'
import { getTxDb } from '@/db/tx'
import {
  categories,
  products,
  purchases,
  purchaseItems,
} from '@/db/schema'
import type { ShoppingRepository } from './types'
import type {
  Category,
  Product,
  Purchase,
  PurchaseWithItems,
  ProductSuggestion,
  MonthlySpending,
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

function toProduct(row: typeof products.$inferSelect): Product {
  return {
    id: row.id,
    name: row.name,
    categoryId: row.categoryId,
    quantity: row.quantity,
    status: row.status,
    carriedOver: row.carriedOver,
    addedBy: row.addedBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function toPurchase(row: typeof purchases.$inferSelect): Purchase {
  return {
    id: row.id,
    purchasedAt: row.purchasedAt,
    totalItems: row.totalItems,
    totalAmount: row.totalAmount !== null ? Number(row.totalAmount) : null,
    store: row.store,
    completedBy: row.completedBy,
  }
}

export class DbRepository implements ShoppingRepository {
  async getList(): Promise<Product[]> {
    const rows = await db
      .select()
      .from(products)
      .orderBy(products.createdAt)
    return rows.map(toProduct)
  }

  async getCategories(): Promise<Category[]> {
    const rows = await db
      .select()
      .from(categories)
      .orderBy(categories.sortOrder)
    return rows.map(toCategory)
  }

  async addProduct(params: {
    name: string
    categoryId: number | null
    quantity: number
    addedBy: string | null
  }): Promise<Product> {
    const existing = await db
      .select()
      .from(products)
      .where(sql`lower(${products.name}) = lower(${params.name})`)
      .limit(1)

    if (existing.length > 0) {
      const updated = await db
        .update(products)
        .set({
          quantity: sql`${products.quantity} + ${params.quantity}`,
          updatedAt: new Date(),
        })
        .where(eq(products.id, existing[0].id))
        .returning()
      return toProduct(updated[0])
    }

    const inserted = await db
      .insert(products)
      .values({
        name: params.name,
        categoryId: params.categoryId,
        quantity: params.quantity,
        addedBy: params.addedBy,
      })
      .returning()
    return toProduct(inserted[0])
  }

  async updateProduct(params: {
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
      .where(eq(products.id, params.id))
      .returning()
    if (!updated[0]) throw new Error(`Product ${params.id} not found`)
    return toProduct(updated[0])
  }

  async deleteProduct(id: number): Promise<void> {
    await db.delete(products).where(eq(products.id, id))
  }

  async setInCart(id: number, value: boolean): Promise<Product> {
    const updated = await db
      .update(products)
      .set({ status: value ? 'in_cart' : 'pending', updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning()
    if (!updated[0]) throw new Error(`Product ${id} not found`)
    return toProduct(updated[0])
  }

  async setUnavailable(id: number, value: boolean): Promise<Product> {
    const updated = await db
      .update(products)
      .set({ status: value ? 'unavailable' : 'pending', updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning()
    if (!updated[0]) throw new Error(`Product ${id} not found`)
    return toProduct(updated[0])
  }

  async completePurchase(
    params: CompletePurchaseInput & { completedBy: string }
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
        .where(eq(products.status, 'in_cart'))

      if (cartItems.length === 0) {
        throw new Error('אין פריטים בעגלה')
      }

      const priceMap = new Map(
        (params.prices ?? []).map((p) => [p.productId, p.unitPrice])
      )

      const totalItems = cartItems.reduce(
        (s, r) => s + r.product.quantity,
        0
      )

      const [purchase] = await tx
        .insert(purchases)
        .values({
          totalItems,
          totalAmount:
            params.totalAmount != null
              ? String(params.totalAmount)
              : null,
          store: params.store ?? null,
          completedBy: params.completedBy,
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

      // Delete cart items
      await tx
        .delete(products)
        .where(eq(products.status, 'in_cart'))

      // Reset unavailable → pending with carried_over
      await tx
        .update(products)
        .set({ status: 'pending', carriedOver: true, updatedAt: new Date() })
        .where(eq(products.status, 'unavailable'))

      return toPurchase(purchase)
    })
  }

  async getPurchaseHistory(params: {
    page: number
  }): Promise<{ purchases: Purchase[]; totalPages: number }> {
    const offset = (params.page - 1) * PAGE_SIZE

    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(purchases)

    const rows = await db
      .select()
      .from(purchases)
      .orderBy(desc(purchases.purchasedAt))
      .limit(PAGE_SIZE)
      .offset(offset)

    const totalPages = Math.max(1, Math.ceil((countRow?.count ?? 0) / PAGE_SIZE))
    return { purchases: rows.map(toPurchase), totalPages }
  }

  async getPurchaseById(id: number): Promise<PurchaseWithItems | null> {
    const [purchase] = await db
      .select()
      .from(purchases)
      .where(eq(purchases.id, id))
      .limit(1)

    if (!purchase) return null

    const items = await db
      .select()
      .from(purchaseItems)
      .where(eq(purchaseItems.purchaseId, id))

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
  }

  async copyPurchaseToList(id: number, addedBy: string | null): Promise<void> {
    const items = await db
      .select()
      .from(purchaseItems)
      .where(eq(purchaseItems.purchaseId, id))

    if (items.length === 0) throw new Error(`Purchase ${id} not found`)

    for (const item of items) {
      const existing = await db
        .select()
        .from(products)
        .where(sql`lower(${products.name}) = lower(${item.productName})`)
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
          name: item.productName,
          categoryId: cat[0]?.id ?? null,
          quantity: item.quantity,
          addedBy,
        })
      }
    }
  }

  async getListVersion(): Promise<string> {
    const [row] = await db
      .select({ maxUpdatedAt: sql<string>`max(${products.updatedAt})::text` })
      .from(products)
    return row?.maxUpdatedAt ?? '0'
  }

  async getProductSuggestions(query: string): Promise<ProductSuggestion[]> {
    if (!query) return []

    const rows = await db.execute(sql`
      SELECT DISTINCT ON (pi.product_name)
        pi.product_name   AS name,
        pi.category_name,
        pi.unit_price,
        c.id              AS category_id
      FROM shopping.purchase_items pi
      LEFT JOIN shopping.categories c ON c.name = pi.category_name
      WHERE pi.product_name ILIKE ${`%${query}%`}
      ORDER BY pi.product_name, (
        SELECT p2.purchased_at
        FROM shopping.purchases p2
        WHERE p2.id = pi.purchase_id
      ) DESC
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
    months: number
  }): Promise<MonthlySpending[]> {
    const rows = await db.execute(sql`
      SELECT
        to_char(purchased_at AT TIME ZONE 'Asia/Jerusalem', 'YYYY-MM') AS month,
        SUM(total_amount)::numeric(10,2) AS total
      FROM shopping.purchases
      WHERE purchased_at >= now() - (${params.months} || ' months')::interval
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

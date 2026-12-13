import {
  pgTable,
  pgEnum,
  pgSchema,
  integer,
  text,
  boolean,
  numeric,
  timestamp,
  index,
  check,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

export const shoppingSchema = pgSchema('shopping')

export const productStatusEnum = shoppingSchema.enum('product_status', [
  'pending',
  'in_cart',
  'unavailable',
])

export const categories = shoppingSchema.table('categories', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  name: text('name').notNull().unique(),
  icon: text('icon').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
})

export const products = shoppingSchema.table(
  'products',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    name: text('name').notNull(),
    categoryId: integer('category_id').references(() => categories.id),
    quantity: integer('quantity').notNull().default(1),
    status: productStatusEnum('status').notNull().default('pending'),
    carriedOver: boolean('carried_over').notNull().default(false),
    addedBy: text('added_by'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [check('quantity_positive', sql`${t.quantity} >= 1`)]
)

export const purchases = shoppingSchema.table('purchases', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  purchasedAt: timestamp('purchased_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  totalItems: integer('total_items').notNull(),
  totalAmount: numeric('total_amount', { precision: 10, scale: 2 }),
  store: text('store'),
  completedBy: text('completed_by').notNull(),
})

export const purchaseItems = shoppingSchema.table(
  'purchase_items',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    purchaseId: integer('purchase_id')
      .notNull()
      .references(() => purchases.id, { onDelete: 'cascade' }),
    productName: text('product_name').notNull(),
    categoryName: text('category_name'),
    quantity: integer('quantity').notNull(),
    unitPrice: numeric('unit_price', { precision: 10, scale: 2 }),
  },
  (t) => [index('purchase_items_product_name_idx').on(t.productName)]
)

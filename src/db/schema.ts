import {
  pgSchema,
  integer,
  text,
  boolean,
  numeric,
  timestamp,
  index,
  check,
  unique,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

export const shoppingSchema = pgSchema('shopping')

export const productStatusEnum = shoppingSchema.enum('product_status', [
  'pending',
  'in_cart',
  'unavailable',
])

export const users = shoppingSchema.table('users', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  displayName: text('display_name').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  passwordChangedAt: timestamp('password_changed_at', { withTimezone: true }),
})

export const households = shoppingSchema.table('households', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  name: text('name'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const householdMembers = shoppingSchema.table(
  'household_members',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    householdId: integer('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull().default('member'),
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('household_members_unique').on(t.householdId, t.userId)]
)

export const householdInvites = shoppingSchema.table('household_invites', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  householdId: integer('household_id')
    .notNull()
    .references(() => households.id, { onDelete: 'cascade' }),
  code: text('code').notNull().unique(),
  createdBy: integer('created_by')
    .notNull()
    .references(() => users.id),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedBy: integer('used_by').references(() => users.id),
})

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
    householdId: integer('household_id')
      .notNull()
      .references(() => households.id),
    name: text('name').notNull(),
    categoryId: integer('category_id').references(() => categories.id),
    quantity: integer('quantity').notNull().default(1),
    status: productStatusEnum('status').notNull().default('pending'),
    carriedOver: boolean('carried_over').notNull().default(false),
    addedBy: text('added_by'),
    addedById: integer('added_by_id').references(() => users.id, { onDelete: 'set null' }),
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
  householdId: integer('household_id')
    .notNull()
    .references(() => households.id),
  purchasedAt: timestamp('purchased_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  totalItems: integer('total_items').notNull(),
  totalAmount: numeric('total_amount', { precision: 10, scale: 2 }),
  store: text('store'),
  completedBy: text('completed_by').notNull(),
  completedById: integer('completed_by_id').references(() => users.id, { onDelete: 'set null' }),
})

export const rateLimitAttempts = shoppingSchema.table(
  'rate_limit_attempts',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    key: text('key').notNull(),
    attemptedAt: timestamp('attempted_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('rate_limit_attempts_key_idx').on(t.key)]
)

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

// One row per revoked user; checked in verifySession to immediately invalidate sessions
// after a forced removal from a household. Cleared on the user's next successful login.
export const sessionRevocations = shoppingSchema.table('session_revocations', {
  userId: integer('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }).notNull().defaultNow(),
})

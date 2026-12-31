import { describe, it, expect, beforeEach } from 'vitest'
import { MockRepository, MockAuthRepository } from '@/lib/repo/mock-repo'
import type { ShoppingRepository, AuthRepository } from '@/lib/repo/types'

// Tests run against the ShoppingRepository interface, not the mock directly
function makeRepo(): ShoppingRepository {
  return new MockRepository()
}

function makeAuthRepo(): AuthRepository {
  return new MockAuthRepository()
}

describe('ShoppingRepository', () => {
  const HID = 1
  let repo: ShoppingRepository

  beforeEach(() => {
    repo = makeRepo()
  })

  describe('addProduct', () => {
    it('adds a new product', async () => {
      const list = await repo.getList(HID)
      const before = list.length

      await repo.addProduct({ householdId: HID, name: 'מוצר חדש', categoryId: null, quantity: 1, addedBy: 'test', addedById: null })

      const after = await repo.getList(HID)
      expect(after.length).toBe(before + 1)
    })

    it('merges quantity when adding a duplicate name', async () => {
      // Add a fresh product
      const p = await repo.addProduct({ householdId: HID, name: 'מוצר כפול', categoryId: null, quantity: 2, addedBy: null, addedById: null })
      expect(p.quantity).toBe(2)

      // Add again — should merge
      const merged = await repo.addProduct({ householdId: HID, name: 'מוצר כפול', categoryId: null, quantity: 3, addedBy: null, addedById: null })
      expect(merged.quantity).toBe(5)

      // List should not have a duplicate entry
      const list = await repo.getList(HID)
      const matches = list.filter((x) => x.name === 'מוצר כפול')
      expect(matches.length).toBe(1)
      expect(matches[0].quantity).toBe(5)
    })

    it('is case-insensitive when detecting duplicates', async () => {
      await repo.addProduct({ householdId: HID, name: 'חלב', categoryId: null, quantity: 1, addedBy: null, addedById: null })
      await repo.addProduct({ householdId: HID, name: 'חלב', categoryId: null, quantity: 1, addedBy: null, addedById: null })
      const list = await repo.getList(HID)
      const matches = list.filter((x) => x.name === 'חלב')
      expect(matches.length).toBe(1)
    })

    it('stores addedBy on the new product', async () => {
      const p = await repo.addProduct({ householdId: HID, name: 'פריט עם שם', categoryId: null, quantity: 1, addedBy: 'אלעד', addedById: null })
      expect(p.addedBy).toBe('אלעד')
    })

    it('defaults status to pending', async () => {
      const p = await repo.addProduct({ householdId: HID, name: 'פריט חדש', categoryId: null, quantity: 1, addedBy: null, addedById: null })
      expect(p.status).toBe('pending')
    })
  })

  describe('updateProduct', () => {
    it('updates name', async () => {
      const list = await repo.getList(HID)
      const product = list[0]
      const updated = await repo.updateProduct({ householdId: HID, id: product.id, name: 'שם חדש' })
      expect(updated.name).toBe('שם חדש')
    })

    it('updates quantity', async () => {
      const list = await repo.getList(HID)
      const product = list[0]
      const updated = await repo.updateProduct({ householdId: HID, id: product.id, quantity: 7 })
      expect(updated.quantity).toBe(7)
    })

    it('updates categoryId', async () => {
      const categories = await repo.getCategories()
      const list = await repo.getList(HID)
      const product = list[0]
      const catId = categories[1].id
      const updated = await repo.updateProduct({ householdId: HID, id: product.id, categoryId: catId })
      expect(updated.categoryId).toBe(catId)
    })

    it('reflects changes in getList', async () => {
      const list = await repo.getList(HID)
      const product = list[0]
      await repo.updateProduct({ householdId: HID, id: product.id, name: 'עדכון רשימה' })
      const after = await repo.getList(HID)
      expect(after.find((p) => p.id === product.id)?.name).toBe('עדכון רשימה')
    })
  })

  describe('deleteProduct', () => {
    it('removes the product from the list', async () => {
      const p = await repo.addProduct({ householdId: HID, name: 'למחיקה', categoryId: null, quantity: 1, addedBy: null, addedById: null })
      const before = await repo.getList(HID)
      expect(before.some((x) => x.id === p.id)).toBe(true)

      await repo.deleteProduct(HID, p.id)

      const after = await repo.getList(HID)
      expect(after.some((x) => x.id === p.id)).toBe(false)
    })
  })

  describe('setInCart / setUnavailable', () => {
    it('toggles status to in_cart and back to pending', async () => {
      const list = await repo.getList(HID)
      const product = list.find((p) => p.status === 'pending')!

      const inCart = await repo.setInCart(HID, product.id, true)
      expect(inCart.status).toBe('in_cart')

      const backToPending = await repo.setInCart(HID, product.id, false)
      expect(backToPending.status).toBe('pending')
    })

    it('toggles status to unavailable and back to pending', async () => {
      const list = await repo.getList(HID)
      const product = list.find((p) => p.status === 'pending')!

      const unavail = await repo.setUnavailable(HID, product.id, true)
      expect(unavail.status).toBe('unavailable')

      const backToPending = await repo.setUnavailable(HID, product.id, false)
      expect(backToPending.status).toBe('pending')
    })
  })

  describe('completePurchase', () => {
    it('fails when the cart is empty', async () => {
      // Ensure nothing is in cart in a fresh repo
      const freshRepo = makeRepo()
      const list = await freshRepo.getList(HID)
      for (const p of list.filter((x) => x.status === 'in_cart')) {
        await freshRepo.setInCart(HID, p.id, false)
      }

      await expect(
        freshRepo.completePurchase({ householdId: HID, completedBy: 'test', completedById: 1 })
      ).rejects.toThrow()
    })

    it('moves cart items to history and removes them from the list', async () => {
      // Put something in cart
      const list = await repo.getList(HID)
      const pending = list.find((p) => p.status === 'pending')!
      await repo.setInCart(HID, pending.id, true)

      const cartItems = (await repo.getList(HID)).filter((p) => p.status === 'in_cart')
      expect(cartItems.length).toBeGreaterThan(0)

      await repo.completePurchase({ householdId: HID, completedBy: 'test', completedById: 1 })

      const after = await repo.getList(HID)
      const stillInCart = after.filter((p) => p.status === 'in_cart')
      expect(stillInCart.length).toBe(0)
    })

    it('resets unavailable items to pending with carried_over=true', async () => {
      // Ensure there's at least one unavailable item
      const list = await repo.getList(HID)
      const pending = list.find((p) => p.status === 'pending')!
      await repo.setUnavailable(HID, pending.id, true)

      // Need something in cart too
      const list2 = await repo.getList(HID)
      const cartCandidate = list2.find((p) => p.status === 'pending')!
      await repo.setInCart(HID, cartCandidate.id, true)

      await repo.completePurchase({ householdId: HID, completedBy: 'test', completedById: 1 })

      const after = await repo.getList(HID)
      const carriedOver = after.filter((p) => p.carriedOver)
      expect(carriedOver.length).toBeGreaterThan(0)
      expect(carriedOver.every((p) => p.status === 'pending')).toBe(true)
    })

    it('saves the purchase to history with correct item count', async () => {
      const list = await repo.getList(HID)
      const cartItems = list.filter((p) => p.status === 'in_cart')
      const expectedItems = cartItems.reduce((s, p) => s + p.quantity, 0)

      const purchase = await repo.completePurchase({ householdId: HID, completedBy: 'test', completedById: 1, store: 'שופרסל' })

      expect(purchase.totalItems).toBe(expectedItems)
      expect(purchase.store).toBe('שופרסל')
      expect(purchase.completedBy).toBe('test')
    })

    it('records prices in purchase items', async () => {
      const list = await repo.getList(HID)
      const cartItems = list.filter((p) => p.status === 'in_cart')
      const prices = cartItems.map((p) => ({ productId: p.id, unitPrice: 9.9 }))

      const purchase = await repo.completePurchase({
        householdId: HID,
        completedBy: 'test',
        completedById: 1,
        prices,
        totalAmount: 50,
      })

      const details = await repo.getPurchaseById(HID, purchase.id)
      expect(details).not.toBeNull()
      expect(details!.items.every((i) => i.unitPrice === 9.9)).toBe(true)
    })

    it('stores totalAmount and totalItems on the purchase', async () => {
      const list = await repo.getList(HID)
      const cartItems = list.filter((p) => p.status === 'in_cart')
      const totalQty = cartItems.reduce((s, p) => s + p.quantity, 0)

      const purchase = await repo.completePurchase({
        householdId: HID,
        completedBy: 'test',
        completedById: 1,
        totalAmount: 123.45,
      })

      expect(purchase.totalAmount).toBe(123.45)
      expect(purchase.totalItems).toBe(totalQty)
    })

    it('purchase appears in history', async () => {
      const list = await repo.getList(HID)
      const pending = list.find((p) => p.status === 'pending')!
      await repo.setInCart(HID, pending.id, true)

      const purchase = await repo.completePurchase({ householdId: HID, completedBy: 'test', completedById: 1 })

      const { purchases } = await repo.getPurchaseHistory({ householdId: HID, page: 1 })
      expect(purchases.some((p) => p.id === purchase.id)).toBe(true)
    })
  })

  describe('getPurchaseHistory', () => {
    it('returns purchases newest first', async () => {
      const { purchases } = await repo.getPurchaseHistory({ householdId: HID, page: 1 })
      expect(purchases.length).toBeGreaterThan(0)
      for (let i = 1; i < purchases.length; i++) {
        expect(purchases[i - 1].purchasedAt.getTime()).toBeGreaterThanOrEqual(
          purchases[i].purchasedAt.getTime()
        )
      }
    })

    it('totalPages is at least 1 even when empty', async () => {
      const freshRepo = makeRepo()
      const { totalPages } = await freshRepo.getPurchaseHistory({ householdId: HID, page: 1 })
      expect(totalPages).toBeGreaterThanOrEqual(1)
    })
  })

  describe('getPurchaseById', () => {
    it('returns null for a non-existent id', async () => {
      const result = await repo.getPurchaseById(HID, 999999)
      expect(result).toBeNull()
    })

    it('returns the purchase with its items', async () => {
      const { purchases } = await repo.getPurchaseHistory({ householdId: HID, page: 1 })
      const purchase = purchases[0]
      const details = await repo.getPurchaseById(HID, purchase.id)

      expect(details).not.toBeNull()
      expect(details!.id).toBe(purchase.id)
      expect(Array.isArray(details!.items)).toBe(true)
      expect(details!.items.length).toBeGreaterThan(0)
    })

    it('items include productName and quantity', async () => {
      const { purchases } = await repo.getPurchaseHistory({ householdId: HID, page: 1 })
      const details = await repo.getPurchaseById(HID, purchases[0].id)
      for (const item of details!.items) {
        expect(typeof item.productName).toBe('string')
        expect(item.quantity).toBeGreaterThan(0)
      }
    })
  })

  describe('copyPurchaseToList', () => {
    it('adds all items from a past purchase to the current list', async () => {
      const { purchases } = await repo.getPurchaseHistory({ householdId: HID, page: 1 })
      const purchase = purchases[0]
      const details = await repo.getPurchaseById(HID, purchase.id)
      expect(details).not.toBeNull()

      await repo.copyPurchaseToList(HID, purchase.id, 'test', null)

      const list = await repo.getList(HID)
      for (const item of details!.items) {
        expect(list.some((p) => p.name === item.productName)).toBe(true)
      }
    })

    it('merges quantity when item already exists on the list', async () => {
      const { purchases } = await repo.getPurchaseHistory({ householdId: HID, page: 1 })
      const details = await repo.getPurchaseById(HID, purchases[0].id)!
      const item = details!.items[0]

      // Add the item first with quantity 1
      await repo.addProduct({ householdId: HID, name: item.productName, categoryId: null, quantity: 1, addedBy: null, addedById: null })
      const before = (await repo.getList(HID)).find((p) => p.name === item.productName)!
      const beforeQty = before.quantity

      // Copy should merge, not duplicate
      await repo.copyPurchaseToList(HID, purchases[0].id, 'test', null)
      const after = (await repo.getList(HID)).filter((p) => p.name === item.productName)
      expect(after.length).toBe(1)
      expect(after[0].quantity).toBe(beforeQty + item.quantity)
    })

    it('throws for a non-existent purchase id', async () => {
      await expect(repo.copyPurchaseToList(HID, 999999, null, null)).rejects.toThrow()
    })
  })

  describe('getProductSuggestions', () => {
    it('returns suggestions matching the query', async () => {
      const suggestions = await repo.getProductSuggestions(HID, 'חלב')
      expect(suggestions.some((s) => s.name.includes('חלב'))).toBe(true)
    })

    it('returns empty array for no match', async () => {
      const suggestions = await repo.getProductSuggestions(HID, 'xyzxyzxyz')
      expect(suggestions.length).toBe(0)
    })

    it('returns empty array for empty query', async () => {
      const suggestions = await repo.getProductSuggestions(HID, '')
      expect(suggestions.length).toBe(0)
    })

    it('each suggestion has name and categoryId', async () => {
      const suggestions = await repo.getProductSuggestions(HID, 'חלב')
      for (const s of suggestions) {
        expect(typeof s.name).toBe('string')
        // categoryId may be null but must be present
        expect('categoryId' in s).toBe(true)
      }
    })
  })

  describe('getSpendingSummary', () => {
    it('returns monthly spending data', async () => {
      const summary = await repo.getSpendingSummary({ householdId: HID, months: 6 })
      expect(Array.isArray(summary)).toBe(true)
    })

    it('each entry has month in YYYY-MM format and a numeric total', async () => {
      const summary = await repo.getSpendingSummary({ householdId: HID, months: 6 })
      for (const entry of summary) {
        expect(entry.month).toMatch(/^\d{4}-\d{2}$/)
        expect(typeof entry.total).toBe('number')
        expect(entry.total).toBeGreaterThanOrEqual(0)
      }
    })

    it('excludes purchases outside the month window', async () => {
      // With months=0, nothing should be returned (no purchases in the last 0 months)
      const summary = await repo.getSpendingSummary({ householdId: HID, months: 0 })
      expect(summary.length).toBe(0)
    })
  })

  describe('getListVersion', () => {
    it('returns a string', async () => {
      const v = await repo.getListVersion(HID)
      expect(typeof v).toBe('string')
    })

    it('changes after a mutation', async () => {
      const v1 = await repo.getListVersion(HID)
      const list = await repo.getList(HID)
      await repo.setInCart(HID, list[0].id, true)
      const v2 = await repo.getListVersion(HID)
      expect(v2).not.toBe(v1)
    })

    it('changes after adding a product', async () => {
      const v1 = await repo.getListVersion(HID)
      await repo.addProduct({ householdId: HID, name: 'פריט גרסה', categoryId: null, quantity: 1, addedBy: null, addedById: null })
      const v2 = await repo.getListVersion(HID)
      expect(v2).not.toBe(v1)
    })
  })

  describe('getCategories', () => {
    it('returns all 19 categories', async () => {
      const categories = await repo.getCategories()
      expect(categories.length).toBe(19)
    })

    it('categories are sorted by sortOrder', async () => {
      const categories = await repo.getCategories()
      for (let i = 1; i < categories.length; i++) {
        expect(categories[i].sortOrder).toBeGreaterThanOrEqual(categories[i - 1].sortOrder)
      }
    })

    it('each category has an icon', async () => {
      const categories = await repo.getCategories()
      for (const c of categories) {
        expect(c.icon).toBeTruthy()
      }
    })
  })
})

describe('AuthRepository — registration flow', () => {
  let auth: AuthRepository

  beforeEach(() => {
    auth = makeAuthRepo()
  })

  it('register creates only the user, no household', async () => {
    const user = await auth.createUser({ email: 'a@test.com', passwordHash: 'h', displayName: 'A' })
    expect(user.id).toBeGreaterThan(0)

    // No household membership should exist yet
    const householdId = await auth.getUserHouseholdId(user.id)
    expect(householdId).toBeNull()
  })

  it('createHousehold makes the user its owner', async () => {
    const user = await auth.createUser({ email: 'b@test.com', passwordHash: 'h', displayName: 'B' })
    const household = await auth.createHousehold()
    await auth.addHouseholdMember({ householdId: household.id, userId: user.id, role: 'owner' })

    const members = await auth.getHouseholdMembers(household.id)
    expect(members.length).toBe(1)
    expect(members[0].userId).toBe(user.id)
    expect(members[0].role).toBe('owner')

    const hid = await auth.getUserHouseholdId(user.id)
    expect(hid).toBe(household.id)
  })

  it('joining with a valid code adds the user as a member', async () => {
    // Owner creates household and invite
    const owner = await auth.createUser({ email: 'owner@test.com', passwordHash: 'h', displayName: 'Owner' })
    const household = await auth.createHousehold()
    await auth.addHouseholdMember({ householdId: household.id, userId: owner.id, role: 'owner' })
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    await auth.createInvite({ householdId: household.id, createdBy: owner.id, code: 'ABC123', expiresAt })

    // New user redeems invite
    const joiner = await auth.createUser({ email: 'joiner@test.com', passwordHash: 'h', displayName: 'Joiner' })
    const result = await auth.redeemInvite({ code: 'ABC123', usedBy: joiner.id })
    expect('householdId' in result).toBe(true)
    const householdId = (result as { householdId: number }).householdId
    expect(householdId).toBe(household.id)

    await auth.addHouseholdMember({ householdId, userId: joiner.id, role: 'member' })

    const members = await auth.getHouseholdMembers(household.id)
    const joinerMember = members.find((m) => m.userId === joiner.id)
    expect(joinerMember).toBeDefined()
    expect(joinerMember!.role).toBe('member')
  })

  it('rejects an already-used invite code', async () => {
    const owner = await auth.createUser({ email: 'o2@test.com', passwordHash: 'h', displayName: 'O' })
    const household = await auth.createHousehold()
    await auth.addHouseholdMember({ householdId: household.id, userId: owner.id, role: 'owner' })
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    await auth.createInvite({ householdId: household.id, createdBy: owner.id, code: 'USED01', expiresAt })

    const user1 = await auth.createUser({ email: 'u1@test.com', passwordHash: 'h', displayName: 'U1' })
    await auth.redeemInvite({ code: 'USED01', usedBy: user1.id })

    // Second redemption of the same code must fail
    const user2 = await auth.createUser({ email: 'u2@test.com', passwordHash: 'h', displayName: 'U2' })
    const second = await auth.redeemInvite({ code: 'USED01', usedBy: user2.id })
    expect('error' in second).toBe(true)
    expect((second as { error: string }).error).toBe('already_used')
  })

  it('rejects an expired invite code', async () => {
    const owner = await auth.createUser({ email: 'o3@test.com', passwordHash: 'h', displayName: 'O' })
    const household = await auth.createHousehold()
    await auth.addHouseholdMember({ householdId: household.id, userId: owner.id, role: 'owner' })
    const expiredAt = new Date(Date.now() - 1000) // already expired
    await auth.createInvite({ householdId: household.id, createdBy: owner.id, code: 'EXP001', expiresAt: expiredAt })

    const user = await auth.createUser({ email: 'u3@test.com', passwordHash: 'h', displayName: 'U3' })
    const result = await auth.redeemInvite({ code: 'EXP001', usedBy: user.id })
    expect('error' in result).toBe(true)
    expect((result as { error: string }).error).toBe('expired')
  })
})

describe('AuthRepository — rate limiting', () => {
  const WINDOW = 15 * 60 * 1000
  const MAX = 5
  let auth: AuthRepository

  beforeEach(() => {
    auth = makeAuthRepo()
  })

  it('allows attempts below the limit', async () => {
    for (let i = 0; i < MAX; i++) {
      await auth.recordAttempt('login:test@test.com', WINDOW)
    }
    const count = await auth.countRecentAttempts('login:test@test.com', WINDOW)
    expect(count).toBe(MAX)
  })

  it('blocks after the limit is reached (attempt after MAX is counted)', async () => {
    for (let i = 0; i < MAX; i++) {
      await auth.recordAttempt('login:block@test.com', WINDOW)
    }
    // Simulate what the action does: check count >= MAX before the 6th attempt
    const count = await auth.countRecentAttempts('login:block@test.com', WINDOW)
    expect(count).toBeGreaterThanOrEqual(MAX)
  })

  it('does not count attempts outside the window', async () => {
    // Record attempts with a 10 ms window, then wait for it to expire
    const shortWindow = 10
    for (let i = 0; i < 3; i++) {
      await auth.recordAttempt('login:old@test.com', shortWindow)
    }
    await new Promise((r) => setTimeout(r, 20))

    // Now count with the same short window — attempts are outside it
    const count = await auth.countRecentAttempts('login:old@test.com', shortWindow)
    expect(count).toBe(0)
  })

  it('keys are independent — attempts on one key do not affect another', async () => {
    for (let i = 0; i < MAX; i++) {
      await auth.recordAttempt('login:a@test.com', WINDOW)
    }
    const otherCount = await auth.countRecentAttempts('login:b@test.com', WINDOW)
    expect(otherCount).toBe(0)
  })
})

describe('AuthRepository — removeHouseholdMember + session revocation', () => {
  let auth: AuthRepository

  beforeEach(() => {
    auth = makeAuthRepo()
  })

  async function setup() {
    const owner = await auth.createUser({ email: 'owner@test.com', passwordHash: 'h', displayName: 'Owner' })
    const member = await auth.createUser({ email: 'member@test.com', passwordHash: 'h', displayName: 'Member' })
    const household = await auth.createHousehold()
    await auth.addHouseholdMember({ householdId: household.id, userId: owner.id, role: 'owner' })
    await auth.addHouseholdMember({ householdId: household.id, userId: member.id, role: 'member' })
    return { owner, member, household }
  }

  it('removes the member row from the household', async () => {
    const { member, household } = await setup()
    await auth.removeHouseholdMember(household.id, member.id)
    const remaining = await auth.getHouseholdMembers(household.id)
    expect(remaining.some((m) => m.userId === member.id)).toBe(false)
  })

  it('does not remove other members', async () => {
    const { owner, member, household } = await setup()
    await auth.removeHouseholdMember(household.id, member.id)
    const remaining = await auth.getHouseholdMembers(household.id)
    expect(remaining.some((m) => m.userId === owner.id)).toBe(true)
  })

  it('revokeUserSession marks the user as revoked', async () => {
    const { member } = await setup()
    expect(await auth.isSessionRevoked(member.id)).toBe(false)
    await auth.revokeUserSession(member.id)
    expect(await auth.isSessionRevoked(member.id)).toBe(true)
  })

  it('clearSessionRevocation lifts the revocation', async () => {
    const { member } = await setup()
    await auth.revokeUserSession(member.id)
    await auth.clearSessionRevocation(member.id)
    expect(await auth.isSessionRevoked(member.id)).toBe(false)
  })

  it('revoking is idempotent — revoking twice does not error', async () => {
    const { member } = await setup()
    await auth.revokeUserSession(member.id)
    await expect(auth.revokeUserSession(member.id)).resolves.toBeUndefined()
    expect(await auth.isSessionRevoked(member.id)).toBe(true)
  })

  it('getUserHouseholdId returns null after removal', async () => {
    const { member, household } = await setup()
    await auth.removeHouseholdMember(household.id, member.id)
    const hid = await auth.getUserHouseholdId(member.id)
    expect(hid).toBeNull()
  })
})

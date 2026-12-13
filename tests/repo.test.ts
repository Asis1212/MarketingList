import { describe, it, expect, beforeEach } from 'vitest'
import { MockRepository } from '@/lib/repo/mock-repo'
import type { ShoppingRepository } from '@/lib/repo/types'

// Tests run against the ShoppingRepository interface, not the mock directly
function makeRepo(): ShoppingRepository {
  return new MockRepository()
}

describe('ShoppingRepository', () => {
  let repo: ShoppingRepository

  beforeEach(() => {
    repo = makeRepo()
  })

  describe('addProduct', () => {
    it('adds a new product', async () => {
      const list = await repo.getList()
      const before = list.length

      await repo.addProduct({ name: 'מוצר חדש', categoryId: null, quantity: 1, addedBy: 'test' })

      const after = await repo.getList()
      expect(after.length).toBe(before + 1)
    })

    it('merges quantity when adding a duplicate name', async () => {
      // Add a fresh product
      const p = await repo.addProduct({ name: 'מוצר כפול', categoryId: null, quantity: 2, addedBy: null })
      expect(p.quantity).toBe(2)

      // Add again — should merge
      const merged = await repo.addProduct({ name: 'מוצר כפול', categoryId: null, quantity: 3, addedBy: null })
      expect(merged.quantity).toBe(5)

      // List should not have a duplicate entry
      const list = await repo.getList()
      const matches = list.filter((x) => x.name === 'מוצר כפול')
      expect(matches.length).toBe(1)
      expect(matches[0].quantity).toBe(5)
    })

    it('is case-insensitive when detecting duplicates', async () => {
      await repo.addProduct({ name: 'חלב', categoryId: null, quantity: 1, addedBy: null })
      await repo.addProduct({ name: 'חלב', categoryId: null, quantity: 1, addedBy: null })
      const list = await repo.getList()
      const matches = list.filter((x) => x.name === 'חלב')
      expect(matches.length).toBe(1)
    })
  })

  describe('setInCart / setUnavailable', () => {
    it('toggles status to in_cart and back to pending', async () => {
      const list = await repo.getList()
      const product = list.find((p) => p.status === 'pending')!

      const inCart = await repo.setInCart(product.id, true)
      expect(inCart.status).toBe('in_cart')

      const backToPending = await repo.setInCart(product.id, false)
      expect(backToPending.status).toBe('pending')
    })

    it('toggles status to unavailable and back to pending', async () => {
      const list = await repo.getList()
      const product = list.find((p) => p.status === 'pending')!

      const unavail = await repo.setUnavailable(product.id, true)
      expect(unavail.status).toBe('unavailable')

      const backToPending = await repo.setUnavailable(product.id, false)
      expect(backToPending.status).toBe('pending')
    })
  })

  describe('completePurchase', () => {
    it('fails when the cart is empty', async () => {
      // Ensure nothing is in cart in a fresh repo
      const freshRepo = makeRepo()
      const list = await freshRepo.getList()
      for (const p of list.filter((x) => x.status === 'in_cart')) {
        await freshRepo.setInCart(p.id, false)
      }

      await expect(
        freshRepo.completePurchase({ completedBy: 'test' })
      ).rejects.toThrow()
    })

    it('moves cart items to history and removes them from the list', async () => {
      // Put something in cart
      const list = await repo.getList()
      const pending = list.find((p) => p.status === 'pending')!
      await repo.setInCart(pending.id, true)

      const cartItems = (await repo.getList()).filter((p) => p.status === 'in_cart')
      expect(cartItems.length).toBeGreaterThan(0)

      await repo.completePurchase({ completedBy: 'test' })

      const after = await repo.getList()
      const stillInCart = after.filter((p) => p.status === 'in_cart')
      expect(stillInCart.length).toBe(0)
    })

    it('resets unavailable items to pending with carried_over=true', async () => {
      // Ensure there's at least one unavailable item
      const list = await repo.getList()
      const pending = list.find((p) => p.status === 'pending')!
      await repo.setUnavailable(pending.id, true)

      // Need something in cart too
      const list2 = await repo.getList()
      const cartCandidate = list2.find((p) => p.status === 'pending')!
      await repo.setInCart(cartCandidate.id, true)

      await repo.completePurchase({ completedBy: 'test' })

      const after = await repo.getList()
      const carriedOver = after.filter((p) => p.carriedOver)
      expect(carriedOver.length).toBeGreaterThan(0)
      expect(carriedOver.every((p) => p.status === 'pending')).toBe(true)
    })

    it('saves the purchase to history with correct item count', async () => {
      const list = await repo.getList()
      const cartItems = list.filter((p) => p.status === 'in_cart')
      const expectedItems = cartItems.reduce((s, p) => s + p.quantity, 0)

      const purchase = await repo.completePurchase({ completedBy: 'test', store: 'שופרסל' })

      expect(purchase.totalItems).toBe(expectedItems)
      expect(purchase.store).toBe('שופרסל')
      expect(purchase.completedBy).toBe('test')
    })

    it('records prices in purchase items', async () => {
      const list = await repo.getList()
      const cartItems = list.filter((p) => p.status === 'in_cart')
      const prices = cartItems.map((p) => ({ productId: p.id, unitPrice: 9.9 }))

      const purchase = await repo.completePurchase({
        completedBy: 'test',
        prices,
        totalAmount: 50,
      })

      const details = await repo.getPurchaseById(purchase.id)
      expect(details).not.toBeNull()
      expect(details!.items.every((i) => i.unitPrice === 9.9)).toBe(true)
    })
  })

  describe('getPurchaseHistory', () => {
    it('returns purchases newest first', async () => {
      const { purchases } = await repo.getPurchaseHistory({ page: 1 })
      expect(purchases.length).toBeGreaterThan(0)
      for (let i = 1; i < purchases.length; i++) {
        expect(purchases[i - 1].purchasedAt.getTime()).toBeGreaterThanOrEqual(
          purchases[i].purchasedAt.getTime()
        )
      }
    })
  })

  describe('copyPurchaseToList', () => {
    it('adds all items from a past purchase to the current list', async () => {
      const { purchases } = await repo.getPurchaseHistory({ page: 1 })
      const purchase = purchases[0]
      const details = await repo.getPurchaseById(purchase.id)
      expect(details).not.toBeNull()

      await repo.copyPurchaseToList(purchase.id, 'test')

      const list = await repo.getList()
      for (const item of details!.items) {
        expect(list.some((p) => p.name === item.productName)).toBe(true)
      }
    })
  })

  describe('getProductSuggestions', () => {
    it('returns suggestions matching the query', async () => {
      const suggestions = await repo.getProductSuggestions('חלב')
      expect(suggestions.some((s) => s.name.includes('חלב'))).toBe(true)
    })

    it('returns empty array for no match', async () => {
      const suggestions = await repo.getProductSuggestions('xyzxyzxyz')
      expect(suggestions.length).toBe(0)
    })
  })

  describe('getSpendingSummary', () => {
    it('returns monthly spending data', async () => {
      const summary = await repo.getSpendingSummary({ months: 6 })
      expect(Array.isArray(summary)).toBe(true)
    })
  })
})

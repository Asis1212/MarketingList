# F-005 — Edit and Delete History Purchases
**Priority:** 🟡 P2 · **Status:** New

## Goal
Let a user correct mistakes in a past purchase (wrong total, wrong store name, wrong item price) and delete a purchase entirely.

## Current state
`/history/[id]` is a read-only server page. The `ShoppingRepository` interface has no `updatePurchase` or `deletePurchase` methods. The `Purchase` and `PurchaseItem` types exist but are immutable from the UI.

## Scope

### Edit
Editable fields on a purchase:
- `store` — free text
- `totalAmount` — number
- `unitPrice` per item — number (optional)

Non-editable: `purchasedAt`, `completedBy`, `items` list (product names, quantities). Those are historical facts.

### Delete
Delete the entire purchase record and its items. This is permanent. The spending chart and suggestions are recalculated from remaining purchases.

## User flow

### Edit
```
/history/[id] → "ערוך" button (top-right of summary card)
  → fields become editable inline (store input, total input, per-item price inputs)
  → "שמור" / "ביטול" buttons appear
  → on save: server action → revalidate → back to read view
```

### Delete
```
/history/[id] → "מחק" button (below items or in a danger zone)
  → confirmation dialog: "האם למחוק קנייה זו לצמיתות?"
  → on confirm: server action → redirect to /history
```

## Architecture

### New repo methods (add to `ShoppingRepository` in `src/lib/repo/types.ts`)
```ts
updatePurchase(params: {
  householdId: number
  id: number
  store?: string | null
  totalAmount?: number | null
  itemPrices?: { purchaseItemId: number; unitPrice: number | null }[]
}): Promise<PurchaseWithItems>

deletePurchase(householdId: number, id: number): Promise<void>
```

### DB repo (`src/lib/repo/db-repo.ts`)
- `updatePurchase`: update `purchases` row (store, totalAmount) + update each `purchase_items` row for the provided prices. Wrap in a transaction.
- `deletePurchase`: delete `purchase_items` first (or rely on ON DELETE CASCADE), then delete `purchases` row. Verify `householdId` matches before deleting.

### Server actions (`src/app/actions/purchases.ts`)
```ts
updatePurchase(params): Promise<ActionResult<PurchaseWithItems>>
deletePurchase(id: number): Promise<ActionResult<void>>
```
Both call `requireSession()`, validate input with Zod, call repo, revalidate `/history` and `/history/[id]`.

### Validations (`src/lib/validations.ts`)
```ts
updatePurchaseSchema — id: number, store: string | null (max 100), totalAmount: number | null (≥ 0), itemPrices: array
deletePurchaseSchema — id: number
```

### UI (`src/app/history/[id]/page.tsx`)
Convert to a client component (or extract an `EditablePurchaseClient` component) to hold edit state:
- `editing: boolean` toggle
- `store`, `totalAmount`, `itemPrices` local state initialised from server data
- "ערוך" button → sets `editing = true`
- In edit mode: replace static text with inputs (same style as `CompletePurchaseDialog`)
- "שמור" calls `updatePurchase` → on success resets `editing = false`
- "ביטול" resets state and `editing = false`
- "מחק" button (always visible, below items) → opens a `<Dialog>` confirmation → calls `deletePurchase` → `router.push('/history')`

## Files to create / change
| File | Change |
|------|--------|
| `src/lib/repo/types.ts` | Add `updatePurchase` and `deletePurchase` to `ShoppingRepository` |
| `src/lib/repo/db-repo.ts` | Implement both methods |
| `src/lib/repo/mock-repo.ts` | Stub both methods |
| `src/lib/validations.ts` | Add `updatePurchaseSchema`, `deletePurchaseSchema` |
| `src/app/actions/purchases.ts` | Add `updatePurchase`, `deletePurchase` server actions |
| `src/app/history/[id]/page.tsx` | Extract client component for inline editing + delete confirmation dialog |

## Done when
- Tapping "ערוך" on a purchase detail page makes store, total, and item prices editable.
- Saving updates the record and returns to read view with the new values.
- Cancelling discards changes with no server call.
- Tapping "מחק" shows a confirmation dialog.
- Confirming deletion removes the purchase and redirects to `/history`.
- The spending chart on `/history` reflects the updated/deleted data after revalidation.
- A user can only edit/delete purchases that belong to their own household.

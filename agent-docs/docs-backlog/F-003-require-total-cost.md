# F-003 — Require Total Cost When Completing a Purchase
**Priority:** 🟡 P2 · **Status:** New

## Goal
Make the total cost field mandatory in the "סיום קנייה" dialog before the user can submit. Right now the field is optional and the purchase can be saved with no cost recorded, which makes the spending history unreliable.

## Current state
`CompletePurchaseDialog` already has a `סה״כ חשבונית` field:
- It auto-calculates from individual item prices (via `autoTotal`).
- The user can override it with a manual value (`totalOverride`).
- If neither item prices nor an override are entered, `displayTotal` is an empty string and `completePurchase` receives `null` for `totalAmount`.

The submit button is currently disabled only when `cartItems.length === 0`.

## Proposed change

### Validation
Block submission when `displayTotal` is empty or not a valid positive number. Show an inline error message below the total field instead of a toast, so it is clear which field is missing.

### UX flow
```
User taps "סיים קנייה" with no total
  → inline error appears: "יש להזין סכום כולל"
  → submit stays disabled until a valid value is present
```

If the user enters item prices, `autoTotal` fills in automatically and no manual entry is needed — the error only appears on a genuine empty submit attempt.

### Label update
Change the label from `סה״כ חשבונית (אופציונלי)` → `סה״כ חשבונית` (drop the "optional" hint).

## Files to change
| File | Change |
|------|--------|
| `src/components/shopping-list/complete-purchase-dialog.tsx` | Add `showTotalError` state, validate on submit, show inline error, update label, disable submit when invalid |

## Done when
- Submitting with no total (no item prices, no override) is blocked and shows an inline Hebrew error.
- Submitting with a valid auto-calculated or manually entered total works as before.
- The total field label no longer says "אופציונלי".
- Existing receipt-scan flow still pre-fills prices and auto-total correctly.

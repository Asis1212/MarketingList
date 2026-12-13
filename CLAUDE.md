# CLAUDE.md — Shopping List App

## Project Overview
A shopping management app shared by two users (a couple). Both users edit one shared list. At the store they mark items as "in cart" or "not available", and finish the trip with "Complete Purchase". That action saves the purchase to history, with optional prices, and carries unavailable items over to the next trip.

## Working with PLAN.md — READ FIRST
`PLAN.md` is the source of truth for build progress. Follow these rules in every session:
1. **Start of session:** read `PLAN.md`, check the Status block, and find the current step: the first `[~]` step, or else the first `[ ]` step.
2. **One step at a time.** Work only on the current step. Do not start later steps or implement future features early. In particular, do not connect the database before its phase (Phase 6). Until then all data comes from the mock repository.
3. **Verify before checking off.** Mark `[x]` only when the step works and `npm run build` still passes. If you can't fix a problem, mark `[!]` and explain why in the Log.
4. **Update the file after each step:** set the checkbox, update the Status block, and add one line to the Log (`YYYY-MM-DD · step · note`).
5. **👤 steps:** stop and ask the user to do them (Vercel and Neon dashboards, secrets). Never create accounts, read secret values or print them.
6. **🛑 Checkpoints:** at the end of a phase, run every check listed in the checkpoint, then stop and summarize what was built and how it was verified. Wait for the user's approval before starting the next phase.
7. **Changes to the plan:** if a step turns out to be wrong or missing, propose the change to the user before editing `PLAN.md`. Never delete steps without approval.
8. **Commit** after each completed step: `feat(<phase>): <step title>`.

## Data Access Layer
All data access goes through the `ShoppingRepository` interface (`src/lib/repo/`). Actions and pages never import Drizzle or the mock store directly.
- `mock-repo.ts`: in-memory, used until the database exists (`DATA_SOURCE=mock`)
- `db-repo.ts`: Drizzle + Neon (`DATA_SOURCE=db`)
- `getRepo()` picks the implementation from `DATA_SOURCE`

The two implementations must behave the same way, since switching to Neon should need no changes in actions or UI.

## Tech Stack
- **Framework:** Next.js 15 (App Router), TypeScript (strict mode)
- **Database:** Neon (serverless Postgres, free tier), connected through the Vercel integration after the first deployment (PLAN.md Phase 6)
  - Driver: `@neondatabase/serverless`
  - Use `drizzle-orm/neon-http` for reads and single-statement writes
  - Use `drizzle-orm/neon-serverless` (WebSocket `Pool`) **only** where an interactive transaction is required (`completePurchase`). The HTTP driver does not support interactive transactions.
  - Local dev (from Phase 6): a separate Neon branch (`dev`), not the production branch
- **ORM:** Drizzle ORM + drizzle-kit (migrations + seed)
- **Auth:** shared password + signed session cookie (`jose`), see the Auth section
- **Styling/UI:** Tailwind CSS + shadcn/ui, lucide-react icons, sonner for toasts
- **Validation:** Zod (shared between client and server)
- **Deployment:** Vercel

## Environment Variables
```
DATA_SOURCE=mock     # mock | db
DATABASE_URL=        # Neon pooled connection string (-pooler host), from Phase 6
APP_PASSWORD=        # shared login password
SESSION_SECRET=      # ≥32 random chars, signs the session cookie
```

## Auth
- Single shared password (`APP_PASSWORD`). There are no user accounts.
- `/login` page asks for the password and an optional display name (e.g. "אלעד"), so the app can show who added an item
- On success, set an httpOnly, secure, sameSite=lax cookie holding a JWT signed with `SESSION_SECRET`, with a 90-day expiry and a `name` claim
- `middleware.ts` protects every route except `/login` and static assets
- Every Server Action checks the session again. Middleware alone is not enough.
- Compare passwords with a constant-time comparison

## Data Model (Postgres)

### `categories`
| column     | type                 | notes             |
|------------|----------------------|-------------------|
| id         | integer identity PK  |                   |
| name       | text                 | unique, not null  |
| icon       | text                 | emoji             |
| sort_order | integer              | display order     |

### `products` — the active shopping list
| column       | type                 | notes                                                   |
|--------------|----------------------|---------------------------------------------------------|
| id           | integer identity PK  |                                                         |
| name         | text                 | not null                                                |
| category_id  | integer              | FK → categories.id                                      |
| quantity     | integer              | default 1, check ≥ 1                                    |
| status       | `product_status` enum | `'pending' \| 'in_cart' \| 'unavailable'`, default `'pending'` |
| carried_over | boolean              | true if unavailable on the previous trip                |
| added_by     | text                 | display name from the session                           |
| created_at   | timestamptz          | default now()                                           |
| updated_at   | timestamptz          | used for sync between the two users                     |

"In cart" and "not available" are values of a single `status` field, not two booleans, because an item can't be both.

### `purchases` — history header
| column       | type                 | notes                                    |
|--------------|----------------------|------------------------------------------|
| id           | integer identity PK  |                                          |
| purchased_at | timestamptz          | default now()                            |
| total_items  | integer              |                                          |
| total_amount | numeric(10,2)        | nullable, receipt total in ₪             |
| store        | text                 | nullable, e.g. "שופרסל"                  |
| completed_by | text                 | display name                             |

### `purchase_items` — history lines
| column        | type                 | notes                                    |
|---------------|----------------------|------------------------------------------|
| id            | integer identity PK  |                                          |
| purchase_id   | integer              | FK → purchases.id, on delete cascade     |
| product_name  | text                 | **snapshot**, not an FK                  |
| category_name | text                 | **snapshot**                             |
| quantity      | integer              |                                          |
| unit_price    | numeric(10,2)        | nullable                                 |

- History stores snapshots, so later edits to products or categories never rewrite past purchases.
- Use Drizzle `numeric(..., { mode: 'number' })` for money. Display it with `Intl.NumberFormat('he-IL', { style: 'currency', currency: 'ILS' })`.
- Index: `purchase_items(product_name)` for autocomplete and price lookups

### Category Seed (Hebrew)
Seed via `npm run db:seed` (idempotent: `ON CONFLICT (name) DO NOTHING`):
1. 🥬 פירות וירקות
2. 🥛 מוצרי חלב וביצים
3. 🍞 לחם ומאפים
4. 🥩 בשר ועוף
5. 🐟 דגים
6. 🧀 נקניקים ומעדניה
7. 🧊 קפואים
8. 🍝 פסטה, אורז ודגנים
9. 🥫 שימורים ורטבים
10. 🧂 תבלינים ואפייה
11. 🥣 דגני בוקר וממרחים
12. 🍫 חטיפים ומתוקים
13. 🥤 משקאות
14. ☕ קפה ותה
15. 🧽 ניקיון ובית
16. 🧴 טואלטיקה והיגיינה
17. 👶 תינוקות
18. 🐾 מזון לחיות מחמד
19. 📦 אחר

## Server Side
Use **Server Actions** for mutations (`src/app/actions/*.ts`) and server-side data functions for reads (`src/lib/data/*.ts`). Every action checks the session, validates input with Zod, and calls `revalidatePath`.

| Action | Description |
|---|---|
| `addProduct(name, categoryId, quantity)` | Add to the list. If an item with the same name is already active, increase its quantity instead of adding a duplicate. |
| `updateProduct(id, {...})` | Edit name, category or quantity |
| `deleteProduct(id)` | Remove from the list |
| `setInCart(id, boolean)` | Toggle `in_cart` ↔ `pending` |
| `setUnavailable(id, boolean)` | Toggle `unavailable` ↔ `pending` |
| `completePurchase({ totalAmount?, store?, prices?: {productId: unitPrice}[] })` | **Single transaction (neon-serverless Pool):** insert a `purchases` row, copy all `in_cart` items to `purchase_items` with their prices, delete them from `products`, reset `unavailable` items to `pending` with `carried_over = true`. Fail if nothing is in the cart. |
| `getPurchaseHistory({ page })` | Paginated list of purchases (date, item count, total amount, store), newest first |
| `getPurchaseById(id)` | One purchase with its items, grouped by category |
| `copyPurchaseToList(id)` | Add all items from a past purchase to the current list (merging quantities) |
| `getProductSuggestions(query)` | Distinct names from `purchase_items`, with their last category and last unit price, for autocomplete |
| `getSpendingSummary({ months })` | Total spending per month, from `purchases.total_amount` |

## Client Side

### Pages
- `/login` — password + display name
- `/` — **Shopping list** (main screen)
  - Items grouped by category (ordered by `sort_order`), collapsible sections
  - Each row: name, quantity stepper, "in cart" checkbox, "not available" button, delete via swipe or menu, and a small "added by" label
  - In-cart items move to the bottom of their group with a strikethrough
  - "הועבר מקנייה קודמת" badge on items with `carried_over = true`
  - Progress bar: X of Y items in cart
  - Sticky bottom bar with a "סיום קנייה" button. It opens a dialog with:
    - a summary of the items in the cart
    - an optional unit price per item, prefilled from the last known price
    - an optional receipt total, auto-calculated from item prices and editable
    - an optional store name
  - Add item: input with autocomplete plus a category select. The category is auto-filled from the last time the product was bought.
- `/history` — list of past purchases (date, store, item count, total ₪) plus a monthly spending card or simple bar chart
- `/history/[id]` — purchase details grouped by category, with prices and a "העתק לרשימה" button

### Sync Between Two Users
- Two phones may use the list at the same time, for example both shopping in the same store
- On the list page, refresh data on window focus and poll every ~10 seconds while the tab is visible (`router.refresh()` or a lightweight `/api/list-version` endpoint that returns `max(updated_at)`)
- No WebSockets needed for v1

### UI/UX Requirements
- **Hebrew, RTL:** `<html lang="he" dir="rtl">`, Hebrew font (Heebo or Rubik via `next/font`). Use logical CSS properties (`ms-*`, `me-*`, `ps-*`, `pe-*`), never `ml`/`mr`.
- **Mobile-first:** the app is used in the store on a phone. Touch targets ≥ 44px, bottom navigation on mobile
- Responsive: two-column layout on desktop (list + add panel)
- Modern, clean design: shadcn/ui components, soft shadows, rounded corners, consistent spacing scale
- Light/dark mode (follows system setting)
- Optimistic updates (`useOptimistic`) for cart toggles so the list feels instant
- Empty states, loading skeletons, toast feedback
- PWA manifest so the app can be added to the home screen

## Project Structure
```
src/
  app/
    login/page.tsx
    page.tsx                 # shopping list
    history/page.tsx
    history/[id]/page.tsx
    actions/auth.ts
    actions/products.ts
    actions/purchases.ts
    layout.tsx
  middleware.ts
  components/
    ui/                      # shadcn
    shopping-list/
    history/
  db/
    schema.ts
    index.ts                 # neon-http drizzle instance
    tx.ts                    # neon-serverless Pool drizzle instance (transactions only)
    seed.ts
  lib/
    auth.ts                  # session sign/verify helpers
    data/                    # read functions (call getRepo())
    repo/
      types.ts               # ShoppingRepository interface
      mock-repo.ts           # in-memory, until Phase 6
      db-repo.ts             # Drizzle + Neon, all DB logic lives here
      index.ts               # getRepo()
    seed-data.ts             # category list, shared by mock repo + DB seed
    types.ts
    validations.ts           # zod schemas
tests/                       # vitest; the same repo test suite runs against the mock repo, and from Phase 6 also against the Neon dev branch
drizzle/                     # generated migrations
```

## Commands
```
npm run dev          # local dev (mock data until Phase 6, then the Neon dev branch)
npm run db:generate  # drizzle-kit generate
npm run db:migrate   # apply migrations
npm run db:seed      # seed categories
npm run build
npm run lint
npm test             # vitest
```

## Conventions
- TypeScript strict; no `any`
- Server Actions are thin wrappers (session → Zod → `getRepo()` → `revalidatePath`); business and DB logic lives in the repository
- Server Actions return `{ success: true, data } | { success: false, error }` and never throw to the client
- Multi-step DB writes run in a transaction through `db/tx.ts`
- Timestamps are stored as `timestamptz` and displayed in the `he-IL` locale with the `Asia/Jerusalem` time zone
- Money is in ₪ (ILS) only
- UI strings in Hebrew; code, comments and commit messages in English
- Components: server components by default, `"use client"` only where interactivity requires it

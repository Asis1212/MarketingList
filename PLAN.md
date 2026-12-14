# PLAN.md — Build Plan

Step-by-step build plan for the Shopping List App. Read `CLAUDE.md` for the full spec (data model, actions, UI requirements, conventions).

## How to Use This File
Rules for working with this file are in `CLAUDE.md` → "Working with PLAN.md".

**Legend:** `[ ]` not started · `[~]` in progress · `[x]` done and verified · `[!]` blocked (see Log) · 👤 user step · 🛑 checkpoint (stop and wait for approval)

**Order:** frontend on mock data first → auth → deploy to Vercel → Neon → sync and PWA → user accounts and households.

## Status
- **Current phase:** Phase 9 — User Accounts and Households (complete, pending user step 9.22)
- **Current step:** 9.22 (👤 user step)
- **Blockers:** none

---

## Phase 0 — Project Setup
- [x] 0.1 Create the Next.js 15 app (TypeScript, App Router, Tailwind, ESLint, `src/` directory)
- [x] 0.2 Turn on TypeScript strict mode; add the `@/*` path alias
- [x] 0.3 Initialize shadcn/ui; add the base components: button, input, checkbox, dialog, select, card, badge, sheet, dropdown-menu, skeleton, progress, sonner
- [x] 0.4 Install `lucide-react`, `zod`; set up `vitest` with an `npm test` script
- [x] 0.5 Root layout: `lang="he" dir="rtl"`, Heebo or Rubik via `next/font`, dark mode following the system setting, `<Toaster />`
- [x] 0.6 Add `.env.example` with all variables from CLAUDE.md, plus `DATA_SOURCE=mock`
- [x] 0.7 `git init`, add `.gitignore` (including `.env*.local`), make the first commit

**🛑 Checkpoint 0:** `npm run dev` shows an empty RTL page in Hebrew font · `npm run build` and `npm run lint` pass with no errors

---

## Phase 1 — Types, Validation and Mock Data Layer
Everything after this phase depends on these interfaces. Getting them right now makes the Neon switch in Phase 5 a swap of one file.

- [x] 1.1 `src/lib/types.ts`: `Category`, `Product`, `ProductStatus`, `Purchase`, `PurchaseItem`, `PurchaseWithItems`, `ProductSuggestion`, `MonthlySpending`, `ActionResult<T>`
- [x] 1.2 `src/lib/validations.ts`: Zod schemas for every action input
- [x] 1.3 `src/lib/repo/types.ts`: a `ShoppingRepository` interface with one method per operation in the CLAUDE.md "Server Side" table
- [x] 1.4 `src/lib/repo/mock-repo.ts`: an in-memory implementation, seeded with the 19 categories and ~12 sample products in different statuses and ~3 past purchases with prices. Implement the real business rules (quantity merge on duplicate add, `completePurchase` logic, carry-over).
- [x] 1.5 `src/lib/repo/index.ts`: `getRepo()` returns the mock repo when `DATA_SOURCE=mock`
- [x] 1.6 `src/lib/seed-data.ts`: the category list as a constant, shared by the mock repo and the later DB seed

**🛑 Checkpoint 1:** `tsc --noEmit` passes · `tests/repo.test.ts` (written against the `ShoppingRepository` interface, not the mock) passes against the mock repo and confirms: adding a duplicate name merges quantities · `completePurchase` moves cart items to history, keeps unavailable items as `pending` + `carried_over`, and fails when the cart is empty

---

## Phase 2 — Server Actions (against the mock repo)
- [x] 2.1 `actions/products.ts`: `addProduct`, `updateProduct`, `deleteProduct`, `setInCart`, `setUnavailable`
- [x] 2.2 `actions/purchases.ts`: `completePurchase`, `copyPurchaseToList`
- [x] 2.3 `lib/data/*`: `getList`, `getCategories`, `getPurchaseHistory`, `getPurchaseById`, `getProductSuggestions`, `getSpendingSummary`
- [x] 2.4 Every action: Zod validation → repo call → `revalidatePath` → returns `ActionResult`. Never throw to the client.
- [x] 2.5 Leave a `// TODO(auth)` at the top of every action; Phase 4 fills it in

**🛑 Checkpoint 2:** `npm run build` passes · invalid input (empty name, quantity 0) returns `{ success: false, error }` and does not throw

---

## Phase 3 — Frontend
Build mobile-first. Check each screen at 375px width and at desktop width before checking it off.

- [x] 3.1 App shell: header, bottom navigation on mobile (רשימה / היסטוריה), side navigation or top navigation on desktop
- [x] 3.2 Shopping list page: items grouped by category, collapsible sections, empty state, loading skeleton
- [x] 3.3 Product row: name, quantity stepper, "in cart" checkbox, "not available" button, delete, "added by" label, carried-over badge; in-cart items sorted to the bottom with a strikethrough
- [x] 3.4 Optimistic updates with `useOptimistic` for status toggles and quantity changes; toast on failure with rollback
- [x] 3.5 Add-item form: autocomplete from `getProductSuggestions`, category auto-filled from the suggestion, quantity
- [x] 3.6 Progress bar (X of Y in cart) and sticky "סיום קנייה" bar
- [x] 3.7 Complete-purchase dialog: cart summary, optional unit price per item (prefilled from the last price), auto-calculated and editable total, optional store
- [x] 3.8 History page: purchase list (date, store, item count, total ₪) and a monthly spending card or chart
- [x] 3.9 Purchase details page: items grouped by category with prices, "העתק לרשימה" button
- [x] 3.10 Polish pass: consistent spacing, touch targets ≥ 44px, logical CSS properties only (no `ml`/`mr`), dark mode check on every screen

**🛑 Checkpoint 3:** Full flow works end-to-end on mock data: add items → mark some in cart, one unavailable → complete purchase with prices → the purchase appears in history with correct totals → the unavailable item is back on the list with a badge → copy a past purchase to the list · no console errors · `npm run build` passes · **stop and show the user screenshots or a local preview for design approval**

---

## Phase 4 — Auth (no database needed)
Done before deployment so the public URL is never left open.

- [x] 4.1 Install `jose`; `lib/auth.ts` with sign and verify helpers (JWT with a `name` claim, 90-day expiry)
- [x] 4.2 `/login` page: password + display name; `actions/auth.ts` with `login` (constant-time comparison against `APP_PASSWORD`) and `logout`
- [x] 4.3 `middleware.ts`: redirect to `/login` when there is no valid session; allow `/login` and static assets
- [x] 4.4 Replace every `// TODO(auth)` with a session check; use the session name for `added_by` and `completed_by`
- [x] 4.5 Logout button in the app shell

**🛑 Checkpoint 4:** No cookie → every page redirects to `/login` · wrong password → error message · right password → the list loads and new items show the display name · calling an action without a session fails · `npm run build` passes

---

## Phase 5 — Deploy to Vercel (still mock data)
- [x] 5.1 Push the repo to GitHub
- [x] 5.2 👤 import the project in Vercel
- [x] 5.3 👤 set `APP_PASSWORD`, `SESSION_SECRET`, `DATA_SOURCE=mock` in Vercel
- [x] 5.4 Deploy and confirm the production build succeeds

**🛑 Checkpoint 5:** The production URL redirects to login · login works · the app loads on a real phone. Note: mock data lives in memory, so it resets between serverless instances. This is expected and Phase 6 fixes it.

---

## Phase 6 — Neon Database
- [x] 6.1 👤 add the Neon integration in Vercel (Storage → Neon) so `DATABASE_URL` is set automatically; create a `dev` branch in Neon for local work
- [x] 6.2 Run `vercel env pull .env.local` (or set `DATABASE_URL` to the dev branch by hand)
- [x] 6.3 Install `drizzle-orm`, `drizzle-kit`, `@neondatabase/serverless`; add `drizzle.config.ts`
- [x] 6.4 `db/schema.ts`: every table, the `product_status` enum, FKs, checks, the `purchase_items(product_name)` index, exactly as in CLAUDE.md (all under `shopping` schema to coexist with fin-io)
- [x] 6.5 `db/index.ts` (neon-http) and `db/tx.ts` (neon-serverless Pool)
- [x] 6.6 Generate and apply the migration on the **dev** branch
- [x] 6.7 `db/seed.ts` using `lib/seed-data.ts` (idempotent); add the `db:*` npm scripts
- [x] 6.8 `lib/repo/db-repo.ts`: implement `ShoppingRepository` against Drizzle; `completePurchase` runs in a transaction through `db/tx.ts`
- [x] 6.9 `getRepo()` returns the DB repo when `DATA_SOURCE=db`
- [x] 6.10 Run `tests/repo.test.ts` against the DB repo on the dev branch, then the Checkpoint 3 flow locally
- [x] 6.11 👤 Apply the migration and seed on the **production** branch; set `DATA_SOURCE=db` in Vercel; redeploy

**🛑 Checkpoint 6:** Data persists after a page refresh and a redeploy · running the seed twice does not create duplicate categories · if one step inside `completePurchase` fails, the transaction rolls back (test once on dev by throwing deliberately) · history totals match the entered prices

---

## Phase 7 — Sync Between Two Users and PWA
- [x] 7.1 `/api/list-version` returns `max(updated_at)` of `products`
- [x] 7.2 List page: poll every ~10 seconds while the tab is visible and refresh on window focus; call `router.refresh()` only when the version changed
- [x] 7.3 PWA: `manifest.webmanifest`, icons, theme color, `display: standalone`, Hebrew app name
- [x] 7.4 Remove the mock repo from production code paths (keep it for tests if useful)

**🛑 Checkpoint 7:** Two devices logged in with different names: a change on one appears on the other within ~10 seconds · the app can be added to the home screen and opens without the browser UI

---

## Phase 8 — Final Check
- [x] 8.1 `npm run build` and `npm run lint` are clean; no `any`; no leftover `TODO`s
- [x] 8.2 Full manual pass on a phone and on desktop, light and dark mode
- [x] 8.3 Verify that no secrets are committed and that `.env.example` is up to date
- [x] 8.4 Write a short `README.md`: setup, env variables, commands, deploy steps

**🛑 Checkpoint 8:** The production app is in use for one real shopping trip by both users

---

## Phase 9 — User Accounts and Households
Replace the shared-password auth with per-user email/password accounts. Users belong to a **household** — a shared account that owns the shopping list and history. Two users in the same household see the same data.

### 9A — Database: users, households, invites
- [x] 9.1 `db/schema.ts`: add `users`, `households`, `household_members`, `household_invites` tables and `household_id` FK on `products` and `purchases` — full column definitions are in CLAUDE.md → "Data Model". Keep the old auth working until step 9.9.
- [x] 9.2 Generate and apply the migration on the **dev** Neon branch; write an idempotent migration script (`db/migrate-households.ts`) that:
  - inserts a `default` household
  - assigns all existing `products` and `purchases` rows to that household
  - does nothing if the `household_id` column is already populated
- [x] 9.3 Update `db/schema.ts` to make `household_id` NOT NULL on `products` and `purchases` after the migration backfill (new migration). Generate and apply.

### 9B — Repository layer
- [x] 9.4 `src/lib/repo/types.ts`: add `householdId: number` to every method that reads or writes user-scoped data (`getList`, `addProduct`, `updateProduct`, `deleteProduct`, `setInCart`, `setUnavailable`, `completePurchase`, `getPurchaseHistory`, `getPurchaseById`, `copyPurchaseToList`, `getListVersion`, `getProductSuggestions`, `getSpendingSummary`). Add a new `AuthRepository` interface (can live in the same file) with: `createUser`, `getUserByEmail`, `createHousehold`, `addHouseholdMember`, `createInvite`, `redeemInvite`, `getHouseholdById`.
- [x] 9.5 `src/lib/repo/db-repo.ts`: implement all the new `AuthRepository` methods. Update all existing methods to filter and write by `household_id`.
- [x] 9.6 `src/lib/repo/mock-repo.ts`: update all method signatures to accept `householdId` (just ignore it in the mock — it already has one fixed household worth of data). Add stub implementations for `AuthRepository` methods for test coverage.
- [x] 9.7 `src/lib/repo/index.ts`: export `getAuthRepo()` returning the DB auth repo (no mock equivalent needed since tests don't cover auth flows).

### 9C — Auth helpers
- [x] 9.8 Install `bcryptjs` and `@types/bcryptjs`. `src/lib/auth.ts`: add `hashPassword(plain)` and `verifyPassword(plain, hash)` using bcrypt with 10 rounds. Update `SessionPayload` to include `userId: number` and `householdId: number` alongside `name`. Update `signSession` and `verifySession` accordingly.
- [x] 9.9 `src/app/actions/auth.ts`: replace the `login` action (was: compare against `APP_PASSWORD`) with:
  - `register(email, password, displayName)` — creates user + household, signs session
  - `login(email, password)` — looks up user, verifies password, signs session
  - `logout` — unchanged
  - `createInvite()` — requires session with a valid householdId, generates a 6-char alphanumeric code, stores it in `household_invites` with a 7-day expiry, returns the code
  - `joinHousehold(code)` — validates the invite, adds the current user to the household, updates their session cookie with the new `householdId`
- [x] 9.10 `src/middleware.ts`: update to redirect to `/login` when there is no valid session; also redirect to `/onboarding` when session has no `householdId` (user registered but hasn't created or joined a household yet).

### 9D — Server Actions and data functions
- [x] 9.11 All actions in `actions/products.ts` and `actions/purchases.ts`: replace the old `verifySession()` check with one that extracts `householdId` from the session and passes it to the repo. Remove any reference to `APP_PASSWORD`.
- [x] 9.12 All data functions in `lib/data/`: same — extract `householdId` from the session and pass it to the repo.
- [x] 9.13 `/api/list-version`: update to pass `householdId` from the session when calling `getListVersion`.

### 9E — UI
- [x] 9.14 `/login` page: replace the password + display name form with an email + password form. Add a "Register" link.
- [x] 9.15 `/register` page: email, display name, password, confirm-password form. On success, the user is logged in and redirected to `/onboarding`.
- [x] 9.16 `/onboarding` page (new): two options:
  - "Create a new household" — calls `createHousehold`, updates session, redirects to `/`
  - "Join an existing household" — text input for a 6-char invite code, calls `joinHousehold`, redirects to `/`
- [x] 9.17 Settings or profile panel (can be a simple page at `/settings`): shows the user's display name, email, household invite code (with a "generate new" button), and a list of household members (name + email). No password change in v1.
- [x] 9.18 Header/nav: replace the plain "logout" button with a small user menu (display name + logout).
- [x] 9.19 Update `.env.example` and `README.md` to match the env vars in CLAUDE.md (remove `APP_PASSWORD`, add `BCRYPT_ROUNDS` as optional).

### 9F — Tests and cleanup
- [x] 9.20 Update `tests/repo.test.ts`: all calls that now require `householdId` pass a fixed value (e.g. `1`). Add basic tests for the new auth repo methods against the mock stubs.
- [x] 9.21 `npm run build`, `npm run lint`, `npm test` all clean. No `any`. No leftover `APP_PASSWORD` references in source files.
- [ ] 9.22 👤 Apply the migration on the **production** Neon branch (run steps 9.2 and 9.3). Remove `APP_PASSWORD` from Vercel env vars. Redeploy.

**🛑 Checkpoint 9:** Registration flow works: new user registers → creates/joins household → sees the list. Login works. Two users in the same household see and edit the same list. A user in a different household cannot see the other household's data. Invite code flow works end-to-end. `npm run build`, `npm run lint`, `npm test` all pass. Production deployed and both users have migrated.

---

## Log
<!-- One line per step: YYYY-MM-DD · step · note -->
2026-12-09 · 1.1–1.6 · Phase 1 complete; all 15 repo tests pass; tsc --noEmit clean; npm run build passes
2026-12-09 · 2.1–2.5 · Phase 2 complete; all server actions + data functions built; Zod v4 issues[] used; npm run build passes
2026-12-13 · 5.1–5.4 · Phase 5 complete; app deployed to Vercel with mock data
2026-12-13 · 6.1–6.9 · Schema under shopping schema (coexists with fin-io), migration applied, 19 categories seeded, db-repo.ts implemented, getRepo() wired; npm run build passes, 15/15 tests pass
2026-12-13 · 6.10–6.11 · db-repo.ts fixes (rows.map → rows.rows.map); loading.tsx added for Suspense; Phase 6 complete
2026-12-13 · 7.1–7.4 · /api/list-version added; list page polls every 10s + focus refresh; PWA manifest + icons; npm run build clean; 15/15 tests pass
2026-12-13 · 8.1–8.4 · lint clean (0 errors); require() replaced with dynamic import(); setState-in-effect fixed with key remount; unused imports removed; README.md written; no secrets in repo; 40/40 tests pass
2026-12-14 · 9.1–9.21 · Phase 9 complete; users/households/invites schema + 2 migrations; bcryptjs auth; register/login/logout/createInvite/joinHousehold actions; middleware; register/onboarding/settings pages; user menu in header; 40/40 tests pass; build and lint clean

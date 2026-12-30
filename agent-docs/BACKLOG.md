# Backlog — Shopping List App

## How to update
- **ID:** `F` feature · `I` idea · `E` enhancement · `B` bug. Numbers are never reused.
- **Priority:** 🔴 P1 urgent · 🟡 P2 important · 🟢 P3 nice to have
- **Status:** `New` → `Planned` → `In progress` → `Done` (or `Dropped`)
- Keep each table sorted by priority. Move `Done` and `Dropped` items to the Archive.

## 🐞 Bugs
| ID | Priority | Status | Description | Notes |
|----|----------|--------|-------------|-------|

## ✨ Features
| ID | Priority | Status | Description | Notes |
|----|----------|--------|-------------|-------|
| F-006 | 🟡 P2 | New | Edit item name inline on the shopping list | `updateProduct` action already supports `name`; just needs a UI on `ProductRow` |
| F-007 | 🟡 P2 | New | Display name edit in Settings | Add editable field + `updateDisplayName` server action; re-issue session on save |
| F-008 | 🟡 P2 | New | Remove a household member (owner only) | New server action + confirmation dialog in Settings |
| F-009 | 🟡 P2 | New | Leave household (non-owner) | Remove `householdMembers` row, invalidate `householdId` in session, redirect to `/onboarding` |
| F-010 | 🟡 P2 | New | Paginate history list | Repo already returns `totalPages`; History page always passes `page: 1` — add "Load more" or infinite scroll |
| F-011 | 🟡 P2 | New | Support more supermarket receipt PDF formats | `scan-receipt.ts` is hard-coded to Rami Levi column layout; add Shufersal / Victory profiles |
| F-012 | 🟢 P3 | New | Rename the household | `households.name` exists but is never set via UI; add field in Settings |
| F-013 | 🟢 P3 | New | Delete account (self-service) | Danger-zone in Settings with password re-confirmation |
| F-014 | 🟢 P3 | New | Recurring / template lists | Save a named item template and reload it into the active list in one tap |
| F-015 | 🟢 P3 | New | History search and filter | Filter past purchases by store, date range, or product name |
| F-016 | 🟢 P3 | New | Export history to CSV | Download all purchases with date, store, item, qty, unit price, total |
| F-017 | 🟢 P3 | New | Budget tracker per trip | Enter a trip budget before shopping; show running total vs budget as coloured progress |
| F-018 | 🟢 P3 | New | Scan receipt from camera photo (OCR) | Current PDF scan only works for Rami Levi PDFs; add image OCR for broader store support |

## 🔧 Enhancements
| ID | Priority | Status | Description | Notes |
|----|----------|--------|-------------|-------|
| E-003 | 🟡 P2 | New | PWA manifest + install prompt | Add `manifest.json`, icons, and service worker so the app is installable on mobile home screen |
| E-004 | 🟡 P2 | New | Bulk-clear cart (mark all as pending) | "Clear cart" action on the progress bar or header to uncheck all items at once |
| E-005 | 🟡 P2 | New | Smart sort: carried-over items to the bottom of each category | Items with `carriedOver: true` are mixed with new items; group them separately so shopper focuses on new items first |
| E-006 | 🟢 P3 | New | Autocomplete: show category icon next to each suggestion | `ProductSuggestion` already carries `categoryName`; display icon in the dropdown |
| E-007 | 🟢 P3 | New | Spending chart improvements | Add tap tooltip, monthly/weekly toggle, average line, and range selector (3 / 6 / 12 months) |
| E-008 | 🟢 P3 | New | Error boundary around the spending chart | If `getSpendingSummary` throws, the whole History page errors; wrap chart in its own boundary |
| E-009 | 🟢 P3 | New | Dark mode toggle in Settings | Explicit Light / Dark / System toggle so users can override OS preference |
| E-010 | 🟢 P3 | New | Category management in Settings | Add / rename / reorder categories per household instead of fixed seed data |
| E-011 | 🟢 P3 | New | Swipe-to-delete on mobile | Replace small delete icon with swipe-left gesture to reduce accidental taps |
| E-012 | 🟢 P3 | New | Notes field per item | Optional `note` column on `products` (e.g. "אורגני בלבד"); shown as secondary line under name |
| E-013 | 🟢 P3 | New | Backoff list-version polling when no changes detected | Fixed 10-second poll hits DB even when only one member is active; exponential backoff or SSE would reduce load |
| E-014 | 🟢 P3 | New | Keyboard shortcut to focus the add-product input | Press `/` or `a` to jump to the name field — quality of life for desktop users |

## 💡 Ideas
| ID | Priority | Status | Description | Notes |
|----|----------|--------|-------------|-------|
| I-001 | 🟢 P3 | New | Web push notifications when the other member updates the list | Would complement the current poll/focus-refresh strategy; requires VAPID keys and a push subscription flow |
| I-002 | 🟢 P3 | New | "Carry over" badge links to source purchase | Store source purchase ID on the product row so the badge tooltip can say which trip an item was unavailable on |
| I-003 | 🟢 P3 | New | Accessibility pass on product rows | Add visible focus rings and improved ARIA to quantity stepper, unavailable button, and delete button |

## 📦 Archive
| ID | Status | Description | Closed on |
|----|--------|-------------|-----------|
| B-002 | Done | Invite code generated with `Math.random()`, not cryptographically secure | 2026-12-30 |
| B-003 | Done | History page missing session guard — throws instead of redirecting on expiry | 2026-12-30 |
| B-004 | Done | Expired and used invite codes never deleted | 2026-12-30 |
| B-005 | Done | `purchases.completedBy` stores display name string — renames break attribution | 2026-12-30 |
| B-006 | Done | `products.addedBy` stores display name string — same issue as B-005 | 2026-12-30 |
| B-001 | Done | "Finish buying" button hidden behind bottom navbar on mobile | 2026-12-30 |
| F-001 | Done | Change / reset password (Part A — change password while logged in) | 2026-12-30 |
| F-002 | Done | Scan receipt to auto-fill item prices (PDF.js, client-side text extraction) | 2026-12-30 |
| F-005 | Done | Edit and delete history purchases | 2026-12-30 |
| F-003 | Done | Require total cost when completing a purchase | 2026-12-30 |
| F-004 | Done | Loading indicator during page navigation and app open | 2026-12-30 |
| E-002 | Done | Verify the registration flow matches PLAN.md | 2026-12-30 |
| E-001 | Done | Rate limiting on login and invite codes | 2026-12-30 |

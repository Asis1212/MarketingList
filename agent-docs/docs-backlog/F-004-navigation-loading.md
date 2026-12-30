# F-004 — Loading Indicator During Page Navigation and App Open
**Priority:** 🟢 P3 · **Status:** New

## Goal
Give the user visual feedback whenever the app is loading — both on the initial open (cold start) and when navigating between pages (shopping list ↔ history ↔ settings).

## Current state
- `src/app/loading.tsx` and `src/app/history/loading.tsx` both exist and render a centered spinner.
- These cover the Next.js Suspense boundary during the **initial server render** of each route.
- There is **no feedback** during client-side navigation (tapping a bottom-nav tab). The page just freezes until the new route's data resolves, with no visual response.

## Proposed approach

### 1. Fix the existing `loading.tsx` files (initial open)
The current spinners render in an empty `min-h-screen` div with no layout chrome (no header, no nav). They should match the app shell so the layout does not shift when content loads.

Replace both with a skeleton that includes the header and bottom nav placeholders, consistent with the real page layout.

Routes that need a `loading.tsx`:
| Route | File |
|-------|------|
| `/` (shopping list) | `src/app/loading.tsx` ✓ exists |
| `/history` | `src/app/history/loading.tsx` ✓ exists |
| `/history/[id]` | `src/app/history/[id]/loading.tsx` — missing |
| `/settings` | `src/app/settings/loading.tsx` — missing |

### 2. Top progress bar for client-side navigation
Next.js 15 App Router does not expose a built-in navigation progress event, but the `next-nprogress-bar` (or similar lightweight package) wraps the router and renders a slim top bar during transitions.

Alternatively, use `usePathname` + `useEffect` in a client component added to the root layout to detect route changes and show/hide a thin bar manually — zero extra dependencies.

**Recommended:** custom `NavigationProgress` client component in `src/components/navigation-progress.tsx`, mounted once in `src/app/layout.tsx`. Uses `usePathname` to detect navigation start/end and animates a 2px primary-colored bar at the top of the viewport.

## Files to create / change
| File | Change |
|------|--------|
| `src/components/navigation-progress.tsx` | New client component — top progress bar on route changes |
| `src/app/layout.tsx` | Mount `<NavigationProgress />` inside `ThemeProvider` |
| `src/app/loading.tsx` | Update spinner to match app shell layout |
| `src/app/history/loading.tsx` | Same |
| `src/app/history/[id]/loading.tsx` | New — same skeleton pattern |
| `src/app/settings/loading.tsx` | New — same skeleton pattern |

## Done when
- Tapping a bottom-nav tab immediately shows the progress bar at the top; it disappears when the page content renders.
- Opening the app cold (or hard-refreshing) shows a skeleton that includes the header and nav areas, not a bare centered spinner.
- No layout shift between the loading state and the loaded page.
- Works in both light and dark mode.

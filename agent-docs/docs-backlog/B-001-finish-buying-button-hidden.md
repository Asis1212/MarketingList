# B-001 — "Finish Buying" Button Hidden Behind Bottom Navbar
**Priority:** 🔴 P1 · **Status:** Done

## Description
On mobile devices with a home indicator (notched iPhones and similar), the sticky "סיום קנייה" (finish buying) button was partially or fully hidden behind the bottom navigation bar when the product list was non-empty.

## Root Cause
The button's sticky position used a hardcoded Tailwind offset `bottom-[72px]`. The bottom nav is 60px tall but also applies `padding-bottom: env(safe-area-inset-bottom)` to clear the device's home indicator (~34px on modern iPhones). This made the actual nav height ~94px on those devices, leaving the button behind it.

## Fix
Replaced the hardcoded class with an inline style that mirrors the nav's actual height:

```tsx
// Before
<div className="sticky bottom-[72px] md:bottom-4 z-30 pb-1">

// After
<div
  className="sticky z-30 pb-1 md:bottom-4"
  style={{ bottom: 'calc(60px + env(safe-area-inset-bottom, 0px))' }}
>
```

**File:** `src/components/shopping-list/shopping-list-client.tsx`

## Affected Devices
- iPhones with Face ID / home indicator (iPhone X and later)
- Any Android device that exposes a non-zero `safe-area-inset-bottom`

## Done When
- The button is fully visible above the navbar on all mobile devices
- Behaviour on desktop (md and above) is unchanged

import { Skeleton } from '@/components/ui/skeleton'

// Header placeholder — matches AppHeader: h-14, sticky top-0
function HeaderSkeleton() {
  return (
    <div className="sticky top-0 z-40 border-b border-border/60 bg-card/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <Skeleton className="h-7 w-7 rounded-lg" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-8 w-8 rounded-full" />
      </div>
    </div>
  )
}

// Bottom nav placeholder — matches BottomNav: fixed, h-[60px], md:hidden
function BottomNavSkeleton() {
  return (
    <div className="fixed bottom-0 start-0 end-0 z-50 border-t border-border/60 bg-card/95 md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      <div className="flex h-[60px]">
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-1 flex-col items-center justify-center gap-1.5">
            <Skeleton className="h-8 w-14 rounded-full" />
            <Skeleton className="h-3 w-10" />
          </div>
        ))}
      </div>
    </div>
  )
}

// Shopping list skeleton — category headers + item rows
export function ShoppingListSkeleton() {
  return (
    <div className="flex min-h-screen flex-col">
      <HeaderSkeleton />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 pb-24 md:pb-8">
        {/* Add item bar */}
        <Skeleton className="mb-4 h-10 w-full rounded-xl" />
        {/* Progress bar */}
        <Skeleton className="mb-4 h-2 w-full rounded-full" />
        {/* Category groups */}
        {[6, 4, 3].map((rowCount, gi) => (
          <div key={gi} className="mb-3 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="border-b border-border/60 px-4 py-2.5">
              <Skeleton className="h-3.5 w-28" />
            </div>
            <div className="flex flex-col divide-y divide-border/60">
              {Array.from({ length: rowCount }).map((_, i) => (
                <div key={i} className="flex items-center justify-between px-4 py-3">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-7 w-20 rounded-lg" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </main>
      <BottomNavSkeleton />
    </div>
  )
}

// History list skeleton — purchase rows + spending chart
export function HistoryListSkeleton() {
  return (
    <div className="flex min-h-screen flex-col">
      <HeaderSkeleton />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 pb-24 md:pb-8">
        {/* Spending chart card */}
        <div className="mb-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
          <Skeleton className="mb-3 h-4 w-32" />
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>
        {/* Purchase rows */}
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="mb-2 flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3.5 shadow-sm">
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-5 w-16" />
          </div>
        ))}
      </main>
      <BottomNavSkeleton />
    </div>
  )
}

// Purchase detail skeleton — summary card + item category groups
export function PurchaseDetailSkeleton() {
  return (
    <div className="flex min-h-screen flex-col">
      <HeaderSkeleton />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 pb-24 md:pb-8">
        <div className="flex flex-col gap-3">
          {/* Back link */}
          <Skeleton className="h-4 w-20" />
          {/* Summary card */}
          <div className="rounded-2xl border border-border bg-card px-4 py-4 shadow-sm">
            <div className="flex items-start justify-between">
              <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-3 w-28" />
              </div>
              <Skeleton className="h-7 w-20" />
            </div>
          </div>
          {/* Item groups */}
          {[4, 3].map((rowCount, gi) => (
            <div key={gi} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
              <div className="border-b border-border/60 px-4 py-2.5">
                <Skeleton className="h-3.5 w-24" />
              </div>
              <div className="flex flex-col divide-y divide-border/60">
                {Array.from({ length: rowCount }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between px-4 py-3">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-4 w-14" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </main>
      <BottomNavSkeleton />
    </div>
  )
}

// Settings skeleton — member list + invite code card
export function SettingsSkeleton() {
  return (
    <div className="flex min-h-screen flex-col">
      <HeaderSkeleton />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 pb-24 md:pb-8">
        <div className="flex flex-col gap-4">
          {/* Household card */}
          <div className="rounded-2xl border border-border bg-card px-4 py-4 shadow-sm">
            <Skeleton className="mb-3 h-4 w-24" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
          {/* Members card */}
          <div className="rounded-2xl border border-border bg-card px-4 py-4 shadow-sm">
            <Skeleton className="mb-3 h-4 w-20" />
            {[0, 1].map((i) => (
              <div key={i} className="flex items-center gap-3 py-2.5">
                <Skeleton className="h-9 w-9 rounded-full" />
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-36" />
                </div>
              </div>
            ))}
          </div>
          {/* Change password */}
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      </main>
      <BottomNavSkeleton />
    </div>
  )
}

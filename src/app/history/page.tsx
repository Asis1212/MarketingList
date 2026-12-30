import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AppHeader } from '@/components/app-header'
import { BottomNav } from '@/components/bottom-nav'
import { getPurchaseHistory, getSpendingSummary } from '@/lib/data/purchases'
import { SpendingChart } from '@/components/history/spending-chart'
import { verifySession } from '@/lib/auth'
import { ShoppingBag, ChevronLeft } from 'lucide-react'

export const dynamic = 'force-dynamic'

function formatDate(date: Date) {
  return new Intl.DateTimeFormat('he-IL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jerusalem',
  }).format(new Date(date))
}

function formatCurrency(amount: number | null) {
  if (amount === null) return null
  return new Intl.NumberFormat('he-IL', {
    style: 'currency',
    currency: 'ILS',
  }).format(amount)
}

export default async function HistoryPage() {
  const session = await verifySession()
  if (!session || !session.householdId) redirect('/login')

  const [{ purchases }, spending] = await Promise.all([
    getPurchaseHistory(1),
    getSpendingSummary(6).catch(() => [] as Awaited<ReturnType<typeof getSpendingSummary>>),
  ])

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader activePath="/history" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 pb-24 md:pb-8" style={{ paddingBottom: 'max(5rem, calc(60px + env(safe-area-inset-bottom, 0px) + 0.5rem))' }}>
        <div className="flex flex-col gap-3">

          {/* Spending chart */}
          {spending.length > 0 && (
            <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
              <div className="px-4 pb-1 pt-3.5">
                <p className="text-[13px] font-semibold text-muted-foreground">הוצאות חודשיות</p>
              </div>
              <div className="px-4 pb-4">
                <SpendingChart data={spending} />
              </div>
            </div>
          )}

          {/* Purchase list */}
          <div className="flex flex-col gap-2">
            {purchases.length === 0 && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card py-16 text-center">
                <ShoppingBag className="h-9 w-9 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">אין עדיין היסטוריה.</p>
              </div>
            )}
            {purchases.map((purchase) => (
              <Link key={purchase.id} href={`/history/${purchase.id}`}>
                <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-sm transition-colors hover:bg-muted/30 active:bg-muted/50">
                  <div className="flex flex-1 flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-semibold">{formatDate(purchase.purchasedAt)}</span>
                      {purchase.store && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                          {purchase.store}
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] text-muted-foreground">
                      {purchase.totalItems} פריטים · {purchase.completedBy}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {purchase.totalAmount !== null && (
                      <span className="text-[15px] font-semibold text-primary">
                        {formatCurrency(purchase.totalAmount)}
                      </span>
                    )}
                    <ChevronLeft className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </main>
      <BottomNav />
    </div>
  )
}


import { redirect } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { BottomNav } from '@/components/bottom-nav'
import { getPurchaseHistory, getSpendingSummary } from '@/lib/data/purchases'
import { SpendingChart } from '@/components/history/spending-chart'
import { HistoryList } from '@/components/history/history-list'
import { ChartErrorBoundary } from '@/components/history/chart-error-boundary'
import { verifySession } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export default async function HistoryPage() {
  const session = await verifySession()
  if (!session || !session.householdId) redirect('/login')

  const [{ purchases, totalPages }, spending] = await Promise.all([
    getPurchaseHistory(1),
    getSpendingSummary(12).catch(() => [] as Awaited<ReturnType<typeof getSpendingSummary>>),
  ])

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader activePath="/history" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 pb-24 md:pb-8" style={{ paddingBottom: 'max(5rem, calc(60px + env(safe-area-inset-bottom, 0px) + 0.5rem))' }}>
        <div className="flex flex-col gap-3">

          {/* Spending chart */}
          {spending.length > 0 && (
            <ChartErrorBoundary>
              <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
                <div className="px-4 pb-1 pt-3.5">
                  <p className="text-[13px] font-semibold text-muted-foreground">הוצאות חודשיות</p>
                </div>
                <div className="px-4 pb-4">
                  <SpendingChart data={spending.slice(-6)} initialMonths={6} />
                </div>
              </div>
            </ChartErrorBoundary>
          )}

          {/* Purchase list */}
          <HistoryList initialPurchases={purchases} initialTotalPages={totalPages} />

        </div>
      </main>
      <BottomNav />
    </div>
  )
}


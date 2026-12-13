import { notFound } from 'next/navigation'
import Link from 'next/link'
import { AppHeader } from '@/components/app-header'
import { BottomNav } from '@/components/bottom-nav'
import { getPurchaseById } from '@/lib/data/purchases'
import { CopyToListButton } from '@/components/history/copy-to-list-button'
import { ChevronRight } from 'lucide-react'
import type { PurchaseItem } from '@/lib/types'

function formatDate(date: Date) {
  return new Intl.DateTimeFormat('he-IL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jerusalem',
  }).format(new Date(date))
}

function formatCurrency(amount: number | null) {
  if (amount === null) return '—'
  return new Intl.NumberFormat('he-IL', { style: 'currency', currency: 'ILS' }).format(amount)
}

export default async function PurchaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const purchase = await getPurchaseById(Number(id))
  if (!purchase) notFound()

  const byCategory = new Map<string | null, PurchaseItem[]>()
  for (const item of purchase.items) {
    const key = item.categoryName
    if (!byCategory.has(key)) byCategory.set(key, [])
    byCategory.get(key)!.push(item)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader activePath="/history" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 pb-24 md:pb-8">
        <div className="flex flex-col gap-3">

          {/* Back link */}
          <Link
            href="/history"
            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
            היסטוריה
          </Link>

          {/* Summary card */}
          <div className="rounded-2xl border border-border bg-card px-4 py-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1.5">
                <span className="text-[15px] font-semibold">{formatDate(purchase.purchasedAt)}</span>
                {purchase.store && (
                  <span className="w-fit rounded-full bg-primary/10 px-2.5 py-0.5 text-[12px] font-medium text-primary">
                    {purchase.store}
                  </span>
                )}
                <p className="text-[13px] text-muted-foreground">
                  {purchase.completedBy} · {purchase.totalItems} פריטים
                </p>
              </div>
              {purchase.totalAmount !== null && (
                <span className="text-xl font-bold text-primary">{formatCurrency(purchase.totalAmount)}</span>
              )}
            </div>
          </div>

          {/* Items by category */}
          {Array.from(byCategory.entries()).map(([catName, items]) => (
            <div key={catName ?? 'none'} className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
              <div className="border-b border-border/60 px-4 py-2.5 text-[13px] font-semibold text-muted-foreground">
                {catName ?? 'ללא קטגוריה'}
              </div>
              <div className="flex flex-col divide-y divide-border/60">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-medium">{item.productName}</span>
                      {item.quantity > 1 && (
                        <span className="text-[13px] text-muted-foreground">×{item.quantity}</span>
                      )}
                    </div>
                    <span className="text-[14px] font-semibold text-muted-foreground">
                      {formatCurrency(item.unitPrice)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Copy to list */}
          <div className="flex justify-center pt-1">
            <CopyToListButton purchaseId={purchase.id} />
          </div>
        </div>
      </main>
      <BottomNav />
    </div>
  )
}


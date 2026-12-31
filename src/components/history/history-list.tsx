'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { loadMorePurchases } from '@/app/actions/purchases'
import { Button } from '@/components/ui/button'
import { ShoppingBag, ChevronLeft, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import type { Purchase } from '@/lib/types'

interface Props {
  initialPurchases: Purchase[]
  initialTotalPages: number
}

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

export function HistoryList({ initialPurchases, initialTotalPages }: Props) {
  const [purchases, setPurchases] = useState(initialPurchases)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(initialTotalPages)
  const [isPending, startTransition] = useTransition()

  const hasMore = currentPage < totalPages

  function handleLoadMore() {
    startTransition(async () => {
      const result = await loadMorePurchases(currentPage + 1)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      setPurchases((prev) => [...prev, ...result.data.purchases])
      setCurrentPage((p) => p + 1)
      setTotalPages(result.data.totalPages)
    })
  }

  if (purchases.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card py-16 text-center">
        <ShoppingBag className="h-9 w-9 text-muted-foreground/30" />
        <p className="text-sm text-muted-foreground">אין עדיין היסטוריה.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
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

      {hasMore && (
        <Button
          variant="outline"
          className="mt-1 w-full rounded-2xl border-border h-11 text-muted-foreground"
          onClick={handleLoadMore}
          disabled={isPending}
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 me-2 animate-spin" />
              טוען…
            </>
          ) : (
            'טען עוד'
          )}
        </Button>
      )}
    </div>
  )
}

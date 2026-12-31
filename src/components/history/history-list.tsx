'use client'

import { useState, useTransition, useMemo } from 'react'
import Link from 'next/link'
import { loadMorePurchases } from '@/app/actions/purchases'
import { Button } from '@/components/ui/button'
import { ShoppingBag, ChevronLeft, Loader2, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import type { Purchase } from '@/lib/types'

interface Props {
  initialPurchases: Purchase[]
  initialTotalPages: number
}

type DateRange = '30d' | '3m' | '6m' | 'all'

const DATE_RANGE_LABELS: Record<DateRange, string> = {
  '30d': '30 יום אחרון',
  '3m': '3 חודשים',
  '6m': '6 חודשים',
  'all': 'הכל',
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

function cutoffForRange(range: DateRange): Date | null {
  const now = new Date()
  if (range === '30d') return new Date(now.getTime() - 30 * 86400_000)
  if (range === '3m') { now.setMonth(now.getMonth() - 3); return now }
  if (range === '6m') { now.setMonth(now.getMonth() - 6); return now }
  return null
}

export function HistoryList({ initialPurchases, initialTotalPages }: Props) {
  const [purchases, setPurchases] = useState(initialPurchases)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(initialTotalPages)
  const [isPending, startTransition] = useTransition()

  const [query, setQuery] = useState('')
  const [dateRange, setDateRange] = useState<DateRange>('all')
  const [storeFilter, setStoreFilter] = useState<string | null>(null)

  const hasMore = currentPage < totalPages

  // Unique store names from all loaded purchases
  const stores = useMemo(() => {
    const names = purchases.map((p) => p.store).filter((s): s is string => !!s)
    return Array.from(new Set(names))
  }, [purchases])

  const isFiltered = query.trim() !== '' || dateRange !== 'all' || storeFilter !== null

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const cutoff = cutoffForRange(dateRange)
    return purchases.filter((p) => {
      if (cutoff && new Date(p.purchasedAt) < cutoff) return false
      if (storeFilter && p.store !== storeFilter) return false
      if (q && !(p.store ?? '').toLowerCase().includes(q)) return false
      return true
    })
  }, [purchases, query, dateRange, storeFilter])

  function clearFilters() {
    setQuery('')
    setDateRange('all')
    setStoreFilter(null)
  }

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

  return (
    <div className="flex flex-col gap-2">

      {/* Search + filter bar */}
      {purchases.length > 0 && (
        <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
          {/* Search input */}
          <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border/60">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              type="search"
              placeholder="חיפוש לפי חנות…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              dir="rtl"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {query && (
              <button onClick={() => setQuery('')} className="text-muted-foreground hover:text-foreground">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Filter chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto px-3 py-2 scrollbar-none">
            {/* Date range chips */}
            {(Object.keys(DATE_RANGE_LABELS) as DateRange[]).map((range) => (
              <button
                key={range}
                onClick={() => setDateRange(range)}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1 text-[12px] font-medium transition-colors border',
                  dateRange === range
                    ? 'bg-primary/10 border-primary/30 text-primary'
                    : 'bg-transparent border-border text-muted-foreground hover:border-primary/30 hover:text-foreground'
                )}
              >
                {DATE_RANGE_LABELS[range]}
              </button>
            ))}

            {/* Divider */}
            {stores.length > 0 && (
              <span className="shrink-0 w-px h-4 bg-border mx-0.5" aria-hidden="true" />
            )}

            {/* Store chips */}
            {stores.map((store) => (
              <button
                key={store}
                onClick={() => setStoreFilter(storeFilter === store ? null : store)}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1 text-[12px] font-medium transition-colors border',
                  storeFilter === store
                    ? 'bg-primary/10 border-primary/30 text-primary'
                    : 'bg-transparent border-border text-muted-foreground hover:border-primary/30 hover:text-foreground'
                )}
              >
                {store}
              </button>
            ))}

            {/* Clear all */}
            {isFiltered && (
              <button
                onClick={clearFilters}
                className="shrink-0 rounded-full px-3 py-1 text-[12px] font-medium border border-dashed border-muted-foreground/40 text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors"
              >
                נקה
              </button>
            )}
          </div>
        </div>
      )}

      {/* Empty state */}
      {filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card py-16 text-center">
          <ShoppingBag className="h-9 w-9 text-muted-foreground/30" />
          <p className="text-sm text-muted-foreground">
            {isFiltered ? 'לא נמצאו קניות התואמות את הסינון.' : 'אין עדיין היסטוריה.'}
          </p>
          {isFiltered && (
            <button onClick={clearFilters} className="text-sm text-primary underline-offset-2 hover:underline">
              נקה סינון
            </button>
          )}
        </div>
      )}

      {/* Purchase rows */}
      {filtered.map((purchase) => (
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

      {/* Load more — only shown when no active filter, to avoid confusion */}
      {hasMore && !isFiltered && (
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

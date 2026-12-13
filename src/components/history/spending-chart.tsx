'use client'

import type { MonthlySpending } from '@/lib/types'

function formatMonth(month: string) {
  const [year, m] = month.split('-')
  return new Intl.DateTimeFormat('he-IL', { month: 'short', year: '2-digit' }).format(
    new Date(Number(year), Number(m) - 1, 1)
  )
}

export function SpendingChart({ data }: { data: MonthlySpending[] }) {
  if (!data.length) return null
  const max = Math.max(...data.map((d) => d.total))

  return (
    <div className="flex items-end gap-1.5 h-28">
      {data.map((d) => {
        const pct = max > 0 ? (d.total / max) * 100 : 0
        return (
          <div key={d.month} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-[10px] text-muted-foreground">
              ₪{Math.round(d.total)}
            </span>
            <div
              className="w-full rounded-t-sm bg-primary/70 transition-all"
              style={{ height: `${Math.max(4, pct * 0.72)}px` }}
            />
            <span className="text-[10px] text-muted-foreground">{formatMonth(d.month)}</span>
          </div>
        )
      })}
    </div>
  )
}

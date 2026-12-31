'use client'

import { useState, useTransition, useRef, useCallback } from 'react'
import type { MonthlySpending } from '@/lib/types'
import { fetchSpendingSummary } from '@/app/actions/purchases'

type Range = 3 | 6 | 12

const RANGES: { label: string; value: Range }[] = [
  { label: '3M', value: 3 },
  { label: '6M', value: 6 },
  { label: '12M', value: 12 },
]

function formatMonth(month: string) {
  const [year, m] = month.split('-')
  return new Intl.DateTimeFormat('he-IL', { month: 'short', year: '2-digit' }).format(
    new Date(Number(year), Number(m) - 1, 1)
  )
}

function formatILS(amount: number) {
  return new Intl.NumberFormat('he-IL', { style: 'currency', currency: 'ILS', maximumFractionDigits: 0 }).format(amount)
}

export function SpendingChart({
  data: initialData,
  initialMonths = 6,
}: {
  data: MonthlySpending[]
  initialMonths?: Range
}) {
  const [data, setData] = useState(initialData)
  const [range, setRange] = useState<Range>(initialMonths)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const [isPending, startTransition] = useTransition()
  const containerRef = useRef<HTMLDivElement>(null)

  const handleRangeChange = useCallback(
    (newRange: Range) => {
      if (newRange === range) return
      setRange(newRange)
      setActiveIndex(null)
      startTransition(async () => {
        const result = await fetchSpendingSummary(newRange)
        if (result.success) setData(result.data)
      })
    },
    [range]
  )

  if (!data.length) return null

  const max = Math.max(...data.map((d) => d.total))
  const avg = data.reduce((sum, d) => sum + d.total, 0) / data.length
  // avg line position as percent from bottom of bar area (72px height)
  const BAR_AREA_H = 72
  const avgPct = max > 0 ? (avg / max) * 100 : 0
  const avgPx = Math.max(2, (avgPct / 100) * BAR_AREA_H)

  return (
    <div className="flex flex-col gap-3">
      {/* Range selector */}
      <div className="flex justify-end gap-1" role="group" aria-label="טווח זמן">
        {RANGES.map(({ label, value }) => (
          <button
            key={value}
            onClick={() => handleRangeChange(value)}
            disabled={isPending}
            aria-pressed={range === value}
            className={[
              'rounded-md px-2.5 py-0.5 text-xs font-medium transition-colors',
              range === value
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted',
            ].join(' ')}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Chart */}
      <div
        ref={containerRef}
        className={[
          'relative flex items-end gap-1.5 transition-opacity duration-150',
          isPending ? 'opacity-40' : 'opacity-100',
        ].join(' ')}
        style={{ height: `${BAR_AREA_H + 36}px` }}
      >
        {/* Average line — sits in the bar area only */}
        {avg > 0 && (
          <div
            className="pointer-events-none absolute inset-x-0 flex items-center"
            style={{ bottom: `${20 + avgPx}px` }}
            aria-hidden="true"
          >
            <div className="h-px flex-1 border-t border-dashed border-muted-foreground/40" />
            <span className="ms-1.5 shrink-0 text-[9px] leading-none text-muted-foreground/60">
              {formatILS(avg)}
            </span>
          </div>
        )}

        {data.map((d, i) => {
          const pct = max > 0 ? (d.total / max) * 100 : 0
          const barH = Math.max(4, (pct / 100) * BAR_AREA_H)
          const isActive = activeIndex === i

          return (
            <div
              key={d.month}
              className="relative flex flex-1 cursor-pointer flex-col items-center"
              style={{ height: `${BAR_AREA_H + 20}px`, justifyContent: 'flex-end' }}
              onClick={() => setActiveIndex(isActive ? null : i)}
            >
              {/* Tooltip */}
              {isActive && (
                <div
                  className="absolute bottom-full mb-1.5 z-10 whitespace-nowrap rounded-md bg-popover px-2 py-1 text-[11px] font-semibold text-popover-foreground shadow-md ring-1 ring-border"
                  style={{ transform: 'translateX(50%) translateX(-50%)' }}
                >
                  {formatMonth(d.month)}: {formatILS(d.total)}
                </div>
              )}

              {/* Bar */}
              <div
                className="w-full rounded-t-sm transition-all duration-200"
                style={{
                  height: `${barH}px`,
                  backgroundColor: isActive
                    ? 'hsl(var(--primary))'
                    : 'hsl(var(--primary) / 0.55)',
                }}
              />

              {/* Month label */}
              <span className="mt-1 block text-[10px] leading-none text-muted-foreground">
                {formatMonth(d.month)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

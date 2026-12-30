'use client'

import { useState, useTransition, useMemo, useRef } from 'react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FileText, Loader2, ChevronDown } from 'lucide-react'
import type { Product, Category, ProductSuggestion } from '@/lib/types'
import { completePurchase } from '@/app/actions/purchases'
import { scanReceiptPdf } from '@/lib/scan-receipt'

const MAX_FILE_BYTES = 10 * 1024 * 1024

interface CompletePurchaseDialogProps {
  open: boolean
  onClose: () => void
  cartItems: Product[]
  categories: Category[]
  suggestions: ProductSuggestion[]
}

function DialogBody({
  onClose,
  cartItems,
  categories,
  suggestions,
}: Omit<CompletePurchaseDialogProps, 'open'>) {
  const initialPrices: Record<number, string> = {}
  for (const item of cartItems) {
    const suggestion = suggestions.find(
      (s) => s.name.toLowerCase() === item.name.toLowerCase()
    )
    if (suggestion?.lastUnitPrice != null) {
      initialPrices[item.id] = String(suggestion.lastUnitPrice)
    }
  }

  const hasInitialPrices = Object.keys(initialPrices).length > 0

  const [store, setStore] = useState('')
  const [prices, setPrices] = useState<Record<number, string>>(initialPrices)
  const [totalOverride, setTotalOverride] = useState('')
  const [unmatchedIds, setUnmatchedIds] = useState<Set<number>>(new Set())
  const [showTotalError, setShowTotalError] = useState(false)
  const [detailOpen, setDetailOpen] = useState(hasInitialPrices)
  const [scanning, setScanning] = useState(false)
  const [pending, startTransition] = useTransition()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const autoTotal = useMemo(() => {
    const calc = cartItems.reduce((sum, item) => {
      const p = parseFloat(prices[item.id] ?? '')
      return isNaN(p) ? sum : sum + p * item.quantity
    }, 0)
    return calc > 0 ? calc.toFixed(2) : ''
  }, [prices, cartItems])

  const displayTotal = totalOverride !== '' ? totalOverride : autoTotal

  function handlePriceChange(id: number, value: string) {
    setPrices((prev) => ({ ...prev, [id]: value }))
    setTotalOverride('')
    setShowTotalError(false)
    if (value) {
      setUnmatchedIds((prev) => { const next = new Set(prev); next.delete(id); return next })
    }
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (file.type !== 'application/pdf') {
      toast.error('יש לבחור קובץ PDF')
      return
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error('הקובץ גדול מדי (מקסימום 10MB)')
      return
    }

    setScanning(true)
    try {
      const items = cartItems.map((p) => ({ id: p.id, name: p.name }))
      const result = await scanReceiptPdf(file, items)

      if (result.matches.length === 0) {
        toast.error('לא נמצאו מחירים בקבלה, מלא ידנית')
        setUnmatchedIds(new Set(cartItems.map((p) => p.id)))
        setDetailOpen(true)
      } else {
        setPrices((prev) => {
          const next = { ...prev }
          for (const m of result.matches) {
            next[m.id] = String(m.unitPrice)
          }
          return next
        })
        setTotalOverride('')
        setUnmatchedIds(new Set(result.unmatched))
        setDetailOpen(true)
        if (result.unmatched.length > 0) {
          toast.warning(`${result.unmatched.length} פריטים לא זוהו — מלא ידנית`)
        } else {
          toast.success('כל המחירים זוהו בהצלחה')
        }
      }
    } catch {
      toast.error('העלאה נכשלה, מלא ידנית')
    } finally {
      setScanning(false)
    }
  }

  function handleSubmit() {
    const total = parseFloat(displayTotal)
    if (isNaN(total) || total <= 0) {
      setShowTotalError(true)
      return
    }

    startTransition(async () => {
      const pricesList = cartItems
        .map((item) => {
          const p = parseFloat(prices[item.id] ?? '')
          return isNaN(p) ? null : { productId: item.id, unitPrice: p }
        })
        .filter(Boolean) as { productId: number; unitPrice: number }[]

      const result = await completePurchase({
        store: store.trim() || null,
        totalAmount: total,
        prices: pricesList,
      })

      if (result.success) {
        toast.success('הקנייה הושלמה!')
        onClose()
      } else {
        toast.error(result.error)
      }
    })
  }

  const totalItems = cartItems.reduce((s, p) => s + p.quantity, 0)
  const isBusy = scanning || pending

  return (
    <>
      <DialogHeader>
        <DialogTitle>סיום קנייה</DialogTitle>
      </DialogHeader>

      <div className="space-y-5">
        <p className="text-sm text-muted-foreground">{totalItems} פריטים בעגלה</p>

        {/* Zone 1 — required total */}
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-muted/40 px-4 py-5">
          <label className="text-[13px] font-medium text-muted-foreground">
            סה״כ חשבונית
          </label>
          <div className="flex items-center gap-1.5">
            <span className="text-2xl font-semibold text-muted-foreground">₪</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={displayTotal}
              onChange={(e) => { setTotalOverride(e.target.value); setShowTotalError(false) }}
              placeholder="0.00"
              className={[
                'w-36 border-0 border-b-2 bg-transparent pb-0.5 text-center text-4xl font-bold tracking-tight outline-none transition-colors',
                'text-foreground placeholder:text-muted-foreground/40',
                showTotalError
                  ? 'border-destructive'
                  : 'border-border focus:border-primary',
              ].join(' ')}
              disabled={isBusy}
            />
          </div>
          {showTotalError && (
            <p className="text-xs text-destructive">יש להזין סכום כולל</p>
          )}

          {/* PDF scan */}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={handleFileSelected}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full rounded-xl"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
          >
            {scanning ? (
              <>
                <Loader2 className="me-2 h-3.5 w-3.5 animate-spin" />
                קורא קבלה…
              </>
            ) : (
              <>
                <FileText className="me-2 h-3.5 w-3.5" />
                העלה קבלה PDF
              </>
            )}
          </Button>
        </div>

        {/* Zone 2 — optional detail, collapsible */}
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => setDetailOpen((v) => !v)}
            className="flex w-full items-center justify-between text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="font-medium">פירוט אופציונלי</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${detailOpen ? 'rotate-180' : ''}`}
            />
          </button>

          <div
            className={`overflow-hidden transition-all duration-200 ease-in-out ${
              detailOpen ? 'max-h-[600px] opacity-100' : 'max-h-0 opacity-0'
            }`}
          >
            <div className="flex flex-col gap-4 pb-1">
              {/* Per-item prices */}
              <div className="space-y-2">
                <p className="text-[12px] font-medium uppercase tracking-wide text-muted-foreground/70">
                  מחיר ליחידה
                </p>
                {cartItems.map((item) => {
                  const cat = categories.find((c) => c.id === item.categoryId)
                  const isUnmatched = unmatchedIds.has(item.id)
                  return (
                    <div key={item.id} className="flex items-center gap-2">
                      <span className="flex-1 truncate text-sm">
                        {cat?.icon} {item.name}
                        {item.quantity > 1 && (
                          <span className="text-muted-foreground"> ×{item.quantity}</span>
                        )}
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-muted-foreground">₪</span>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={prices[item.id] ?? ''}
                          onChange={(e) => handlePriceChange(item.id, e.target.value)}
                          className={`h-8 w-24 text-sm${isUnmatched ? ' ring-2 ring-yellow-400' : ''}`}
                          placeholder="0.00"
                          disabled={isBusy}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Store */}
              <div className="flex items-center gap-2">
                <span className="flex-1 text-sm text-muted-foreground">חנות</span>
                <Input
                  value={store}
                  onChange={(e) => setStore(e.target.value)}
                  className="h-8 w-32 text-sm"
                  placeholder="שם החנות"
                  disabled={isBusy}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={isBusy}>
          ביטול
        </Button>
        <Button onClick={handleSubmit} disabled={isBusy || cartItems.length === 0}>
          {pending ? 'שומר…' : 'סיים קנייה'}
        </Button>
      </DialogFooter>
    </>
  )
}

export function CompletePurchaseDialog({
  open,
  onClose,
  cartItems,
  categories,
  suggestions,
}: CompletePurchaseDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        {/* key remounts DialogBody on each open, resetting all state */}
        <DialogBody
          key={open ? 'open' : 'closed'}
          onClose={onClose}
          cartItems={cartItems}
          categories={categories}
          suggestions={suggestions}
        />
      </DialogContent>
    </Dialog>
  )
}

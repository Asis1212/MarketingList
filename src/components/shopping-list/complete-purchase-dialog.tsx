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
import { Camera, Loader2 } from 'lucide-react'
import type { Product, Category, ProductSuggestion } from '@/lib/types'
import { completePurchase } from '@/app/actions/purchases'
import { scanReceipt } from '@/lib/scan-receipt'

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

  const [store, setStore] = useState('')
  const [prices, setPrices] = useState<Record<number, string>>(initialPrices)
  const [totalOverride, setTotalOverride] = useState('')
  const [unmatchedIds, setUnmatchedIds] = useState<Set<number>>(new Set())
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
    // User manually filled in an unmatched item — remove yellow highlight
    if (value) {
      setUnmatchedIds((prev) => { const next = new Set(prev); next.delete(id); return next })
    }
  }

  function handleScanClick() {
    fileInputRef.current?.click()
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    // Reset so the same file can be re-selected
    e.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      toast.error('יש לבחור קובץ תמונה')
      return
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error('הקובץ גדול מדי (מקסימום 10MB)')
      return
    }

    setScanning(true)
    try {
      const items = cartItems.map((p) => ({ id: p.id, name: p.name }))
      const result = await scanReceipt(file, items)

      if (result.matches.length === 0) {
        toast.error('לא נמצאו מחירים בקבלה, מלא ידנית')
        setUnmatchedIds(new Set(cartItems.map((p) => p.id)))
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
        if (result.unmatched.length > 0) {
          toast.warning(`${result.unmatched.length} פריטים לא זוהו — מלא ידנית`)
        } else {
          toast.success('כל המחירים זוהו בהצלחה')
        }
      }
    } catch {
      toast.error('הסריקה נכשלה, מלא ידנית')
    } finally {
      setScanning(false)
    }
  }

  function handleSubmit() {
    startTransition(async () => {
      const pricesList = cartItems
        .map((item) => {
          const p = parseFloat(prices[item.id] ?? '')
          return isNaN(p) ? null : { productId: item.id, unitPrice: p }
        })
        .filter(Boolean) as { productId: number; unitPrice: number }[]

      const total = parseFloat(displayTotal)

      const result = await completePurchase({
        store: store.trim() || null,
        totalAmount: isNaN(total) ? null : total,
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

      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {totalItems} פריטים בעגלה
        </p>

        {/* Scan button */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileSelected}
        />
        <Button
          type="button"
          variant="outline"
          className="w-full rounded-xl"
          onClick={handleScanClick}
          disabled={isBusy}
        >
          {scanning ? (
            <>
              <Loader2 className="h-4 w-4 me-2 animate-spin" />
              סורק קבלה…
            </>
          ) : (
            <>
              <Camera className="h-4 w-4 me-2" />
              סרוק קבלה
            </>
          )}
        </Button>

        {/* Price per item */}
        <div className="space-y-2">
          <p className="text-sm font-medium">מחיר ליחידה (אופציונלי)</p>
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
                  />
                </div>
              </div>
            )
          })}
        </div>

        {/* Total */}
        <div className="flex items-center gap-2">
          <span className="flex-1 text-sm font-medium">סה״כ חשבונית</span>
          <div className="flex items-center gap-1">
            <span className="text-xs text-muted-foreground">₪</span>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={displayTotal}
              onChange={(e) => setTotalOverride(e.target.value)}
              className="h-8 w-24 text-sm"
              placeholder="0.00"
            />
          </div>
        </div>

        {/* Store */}
        <div className="flex items-center gap-2">
          <span className="flex-1 text-sm font-medium">חנות (אופציונלי)</span>
          <Input
            value={store}
            onChange={(e) => setStore(e.target.value)}
            className="h-8 w-32 text-sm"
            placeholder="שם החנות"
          />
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

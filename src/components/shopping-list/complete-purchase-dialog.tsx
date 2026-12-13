'use client'

import { useState, useTransition, useEffect } from 'react'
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
import type { Product, Category, ProductSuggestion } from '@/lib/types'
import { completePurchase } from '@/app/actions/purchases'

interface CompletePurchaseDialogProps {
  open: boolean
  onClose: () => void
  cartItems: Product[]
  categories: Category[]
  suggestions: ProductSuggestion[]
}

export function CompletePurchaseDialog({
  open,
  onClose,
  cartItems,
  categories,
  suggestions,
}: CompletePurchaseDialogProps) {
  const [store, setStore] = useState('')
  const [prices, setPrices] = useState<Record<number, string>>({})
  const [totalAmount, setTotalAmount] = useState('')
  const [totalManuallyEdited, setTotalManuallyEdited] = useState(false)
  const [pending, startTransition] = useTransition()

  // Pre-fill prices from last known price; reset manual-edit flag when dialog opens
  useEffect(() => {
    if (!open) return
    setTotalManuallyEdited(false)
    const initial: Record<number, string> = {}
    for (const item of cartItems) {
      const suggestion = suggestions.find(
        (s) => s.name.toLowerCase() === item.name.toLowerCase()
      )
      if (suggestion?.lastUnitPrice != null) {
        initial[item.id] = String(suggestion.lastUnitPrice)
      }
    }
    setPrices(initial)
  }, [open, cartItems, suggestions])

  // Auto-calculate total from prices, unless the user manually edited the total field
  useEffect(() => {
    if (totalManuallyEdited) return
    const calc = cartItems.reduce((sum, item) => {
      const p = parseFloat(prices[item.id] ?? '')
      return isNaN(p) ? sum : sum + p * item.quantity
    }, 0)
    if (calc > 0) setTotalAmount(calc.toFixed(2))
  }, [prices, cartItems, totalManuallyEdited])

  function handlePriceChange(id: number, value: string) {
    setPrices((prev) => ({ ...prev, [id]: value }))
  }

  function handleTotalChange(value: string) {
    setTotalManuallyEdited(true)
    setTotalAmount(value)
  }

  function handleSubmit() {
    startTransition(async () => {
      const pricesList = cartItems
        .map((item) => {
          const p = parseFloat(prices[item.id] ?? '')
          return isNaN(p) ? null : { productId: item.id, unitPrice: p }
        })
        .filter(Boolean) as { productId: number; unitPrice: number }[]

      const total = parseFloat(totalAmount)

      const result = await completePurchase({
        store: store.trim() || null,
        totalAmount: isNaN(total) ? null : total,
        prices: pricesList,
      })

      if (result.success) {
        toast.success('הקנייה הושלמה!')
        setStore('')
        setPrices({})
        setTotalAmount('')
        setTotalManuallyEdited(false)
        onClose()
      } else {
        toast.error(result.error)
      }
    })
  }

  const totalItems = cartItems.reduce((s, p) => s + p.quantity, 0)

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>סיום קנייה</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {totalItems} פריטים בעגלה
          </p>

          {/* Price per item */}
          <div className="space-y-2">
            <p className="text-sm font-medium">מחיר ליחידה (אופציונלי)</p>
            {cartItems.map((item) => {
              const cat = categories.find((c) => c.id === item.categoryId)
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
                      className="h-8 w-24 text-sm"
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
                value={totalAmount}
                onChange={(e) => handleTotalChange(e.target.value)}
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
          <Button variant="outline" onClick={onClose} disabled={pending}>
            ביטול
          </Button>
          <Button onClick={handleSubmit} disabled={pending || cartItems.length === 0}>
            {pending ? 'שומר…' : 'סיים קנייה'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

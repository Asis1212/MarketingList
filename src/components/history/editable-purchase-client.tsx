'use client'

import { useState, useTransition, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Pencil, Trash2, Loader2, Check, X, FileText } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CopyToListButton } from '@/components/history/copy-to-list-button'
import { updatePurchase, deletePurchase } from '@/app/actions/purchases'
import { scanReceiptPdf } from '@/lib/scan-receipt'
import type { PurchaseWithItems, PurchaseItem } from '@/lib/types'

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

interface EditablePurchaseClientProps {
  purchase: PurchaseWithItems
}

export function EditablePurchaseClient({ purchase }: EditablePurchaseClientProps) {
  const router = useRouter()

  const [editing, setEditing] = useState(false)
  const [store, setStore] = useState(purchase.store ?? '')
  const [totalAmount, setTotalAmount] = useState(
    purchase.totalAmount !== null ? String(purchase.totalAmount) : ''
  )
  const [itemPrices, setItemPrices] = useState<Record<number, string>>(
    Object.fromEntries(
      purchase.items.map((item) => [item.id, item.unitPrice !== null ? String(item.unitPrice) : ''])
    )
  )
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [unmatchedIds, setUnmatchedIds] = useState<Set<number>>(new Set())
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [savePending, startSave] = useTransition()
  const [deletePending, startDelete] = useTransition()

  const byCategory = new Map<string | null, PurchaseItem[]>()
  for (const item of purchase.items) {
    const key = item.categoryName
    if (!byCategory.has(key)) byCategory.set(key, [])
    byCategory.get(key)!.push(item)
  }

  function handleCancel() {
    setStore(purchase.store ?? '')
    setTotalAmount(purchase.totalAmount !== null ? String(purchase.totalAmount) : '')
    setItemPrices(
      Object.fromEntries(
        purchase.items.map((item) => [item.id, item.unitPrice !== null ? String(item.unitPrice) : ''])
      )
    )
    setUnmatchedIds(new Set())
    setEditing(false)
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (file.type !== 'application/pdf') {
      toast.error('יש לבחור קובץ PDF')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('הקובץ גדול מדי (מקסימום 10MB)')
      return
    }

    setScanning(true)
    try {
      const items = purchase.items.map((i) => ({ id: i.id, name: i.productName }))
      const result = await scanReceiptPdf(file, items)

      if (result.matches.length === 0) {
        toast.error('לא נמצאו מחירים בקבלה, מלא ידנית')
        setUnmatchedIds(new Set(purchase.items.map((i) => i.id)))
      } else {
        setItemPrices((prev) => {
          const next = { ...prev }
          for (const m of result.matches) {
            next[m.id] = String(m.unitPrice)
          }
          return next
        })
        setUnmatchedIds(new Set(result.unmatched))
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

  function handleSave() {
    startSave(async () => {
      const total = parseFloat(totalAmount)
      const result = await updatePurchase({
        id: purchase.id,
        store: store.trim() || null,
        totalAmount: isNaN(total) ? null : total,
        itemPrices: purchase.items.map((item) => {
          const p = parseFloat(itemPrices[item.id] ?? '')
          return { purchaseItemId: item.id, unitPrice: isNaN(p) ? null : p }
        }),
      })
      if (result.success) {
        toast.success('הקנייה עודכנה')
        setEditing(false)
        router.refresh()
      } else {
        toast.error(result.error)
      }
    })
  }

  function handleDelete() {
    startDelete(async () => {
      const result = await deletePurchase(purchase.id)
      if (result && !result.success) {
        toast.error(result.error)
        setConfirmDelete(false)
      }
      // on success, deletePurchase redirects server-side — no client action needed
    })
  }

  const isBusy = savePending || deletePending || scanning

  return (
    <div className="flex flex-col gap-3">
      {/* Summary card */}
      <div className="rounded-2xl border border-border bg-card px-4 py-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-1 flex-col gap-1.5">
            <span className="text-[15px] font-semibold">{formatDate(purchase.purchasedAt)}</span>

            {/* Store — static or input */}
            {editing ? (
              <Input
                value={store}
                onChange={(e) => setStore(e.target.value)}
                placeholder="שם החנות"
                className="h-8 max-w-[180px] text-sm"
                maxLength={100}
                disabled={isBusy}
              />
            ) : (
              purchase.store && (
                <span className="w-fit rounded-full bg-primary/10 px-2.5 py-0.5 text-[12px] font-medium text-primary">
                  {purchase.store}
                </span>
              )
            )}

            <p className="text-[13px] text-muted-foreground">
              {purchase.completedBy} · {purchase.totalItems} פריטים
            </p>
          </div>

          {/* Total — static or input */}
          <div className="flex flex-col items-end gap-2">
            {editing ? (
              <div className="flex items-center gap-1">
                <span className="text-xs text-muted-foreground">₪</span>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  className="h-8 w-24 text-sm"
                  placeholder="0.00"
                  disabled={isBusy}
                />
              </div>
            ) : (
              purchase.totalAmount !== null && (
                <span className="text-xl font-bold text-primary">
                  {formatCurrency(purchase.totalAmount)}
                </span>
              )
            )}

            {/* Edit / save / cancel controls */}
            {editing ? (
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-muted-foreground"
                  onClick={handleCancel}
                  disabled={isBusy}
                >
                  <X className="h-3.5 w-3.5" />
                  ביטול
                </Button>
                <Button
                  size="sm"
                  className="h-7 gap-1 px-2.5"
                  onClick={handleSave}
                  disabled={isBusy}
                >
                  {savePending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  שמור
                </Button>
              </div>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 gap-1 px-2 text-muted-foreground"
                onClick={() => setEditing(true)}
              >
                <Pencil className="h-3.5 w-3.5" />
                ערוך
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Scan button — only in edit mode */}
      {editing && (
        <>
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
            className="w-full rounded-xl"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
          >
            {scanning ? (
              <>
                <Loader2 className="me-2 h-4 w-4 animate-spin" />
                קורא קבלה…
              </>
            ) : (
              <>
                <FileText className="me-2 h-4 w-4" />
                העלה קבלה PDF
              </>
            )}
          </Button>
        </>
      )}

      {/* Items by category */}
      {Array.from(byCategory.entries()).map(([catName, items]) => (
        <div
          key={catName ?? 'none'}
          className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
        >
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

                {editing ? (
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground">₪</span>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={itemPrices[item.id] ?? ''}
                      onChange={(e) => {
                        setItemPrices((prev) => ({ ...prev, [item.id]: e.target.value }))
                        if (e.target.value) {
                          setUnmatchedIds((prev) => { const next = new Set(prev); next.delete(item.id); return next })
                        }
                      }}
                      className={`h-8 w-24 text-sm${unmatchedIds.has(item.id) ? ' ring-2 ring-yellow-400' : ''}`}
                      placeholder="0.00"
                      disabled={isBusy}
                    />
                  </div>
                ) : (
                  <span className="text-[14px] font-semibold text-muted-foreground">
                    {formatCurrency(item.unitPrice)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Copy to list */}
      <div className="flex justify-center pt-1">
        <CopyToListButton purchaseId={purchase.id} />
      </div>

      {/* Delete — quiet link, always visible */}
      <div className="flex justify-center pb-2">
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="flex items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-destructive"
        >
          <Trash2 className="h-3.5 w-3.5" />
          מחק קנייה
        </button>
      </div>

      {/* Delete confirmation dialog */}
      <Dialog open={confirmDelete} onOpenChange={(v) => !v && setConfirmDelete(false)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>מחיקת קנייה</DialogTitle>
            <DialogDescription>
              פעולה זו אינה הפיכה. הקנייה וכל הפריטים שלה יימחקו לצמיתות.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmDelete(false)}
              disabled={deletePending}
            >
              ביטול
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deletePending}
            >
              {deletePending ? (
                <>
                  <Loader2 className="me-1.5 h-4 w-4 animate-spin" />
                  מוחק…
                </>
              ) : (
                'מחק לצמיתות'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

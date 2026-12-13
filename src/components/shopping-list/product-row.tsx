'use client'

import { useTransition } from 'react'
import { Trash2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'
import type { Product, Category } from '@/lib/types'
import { setInCart, setUnavailable, deleteProduct, updateProduct } from '@/app/actions/products'

interface ProductRowProps {
  product: Product
  category: Category | undefined
  onOptimisticUpdate: (id: number, patch: Partial<Product>) => void
  onOptimisticDelete: (id: number) => void
}

export function ProductRow({
  product,
  category,
  onOptimisticUpdate,
  onOptimisticDelete,
}: ProductRowProps) {
  const [pending, startTransition] = useTransition()

  const inCart = product.status === 'in_cart'
  const unavailable = product.status === 'unavailable'

  function handleCartToggle(checked: boolean) {
    const prevStatus = product.status
    startTransition(async () => {
      onOptimisticUpdate(product.id, { status: checked ? 'in_cart' : 'pending' })
      const result = await setInCart(product.id, checked)
      if (!result.success) {
        onOptimisticUpdate(product.id, { status: prevStatus })
        toast.error(result.error)
      }
    })
  }

  function handleUnavailableToggle() {
    const prevStatus = product.status
    const next = unavailable ? 'pending' : 'unavailable'
    startTransition(async () => {
      onOptimisticUpdate(product.id, { status: next })
      const result = await setUnavailable(product.id, !unavailable)
      if (!result.success) {
        onOptimisticUpdate(product.id, { status: prevStatus })
        toast.error(result.error)
      }
    })
  }

  function handleDelete() {
    startTransition(async () => {
      onOptimisticDelete(product.id)
      const result = await deleteProduct(product.id)
      if (!result.success) {
        toast.error(result.error)
      }
    })
  }

  function handleQuantityChange(delta: number) {
    const next = Math.max(1, product.quantity + delta)
    if (next === product.quantity) return
    const prevQuantity = product.quantity
    startTransition(async () => {
      onOptimisticUpdate(product.id, { quantity: next })
      const result = await updateProduct(product.id, { quantity: next })
      if (!result.success) {
        onOptimisticUpdate(product.id, { quantity: prevQuantity })
        toast.error(result.error)
      }
    })
  }

  return (
    <div
      className={cn(
        'flex items-center gap-3 px-4 py-3 transition-opacity',
        pending && 'opacity-60',
        inCart && 'opacity-60'
      )}
    >
      {/* Cart checkbox */}
      <Checkbox
        checked={inCart}
        onCheckedChange={(v) => handleCartToggle(v === true)}
        className={cn(
          'h-5 w-5 shrink-0',
          'data-[state=checked]:bg-primary data-[state=checked]:border-primary'
        )}
        aria-label="בעגלה"
        disabled={unavailable}
      />

      {/* Name + badges */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              'text-[15px] font-medium leading-tight',
              inCart && 'line-through text-muted-foreground'
            )}
          >
            {category?.icon && <span className="me-1 text-[14px]">{category.icon}</span>}
            {product.name}
          </span>
          {product.carriedOver && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 border border-amber-200 dark:bg-amber-900/20 dark:border-amber-800 dark:text-amber-400">
              מהקנייה הקודמת
            </span>
          )}
          {unavailable && (
            <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
              לא זמין
            </span>
          )}
        </div>
        {product.addedBy && (
          <p className="mt-0.5 text-[12px] text-muted-foreground">{product.addedBy}</p>
        )}
      </div>

      {/* Quantity stepper */}
      <div className="flex items-center gap-0.5">
        <button
          onClick={() => handleQuantityChange(-1)}
          disabled={product.quantity <= 1 || pending}
          className="flex h-8 w-8 items-center justify-center rounded-full text-[16px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
          aria-label="הפחת כמות"
        >
          −
        </button>
        <span className="w-5 text-center text-sm font-semibold tabular-nums">{product.quantity}</span>
        <button
          onClick={() => handleQuantityChange(1)}
          disabled={pending}
          className="flex h-8 w-8 items-center justify-center rounded-full text-[16px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
          aria-label="הוסף כמות"
        >
          +
        </button>
      </div>

      {/* Unavailable button */}
      <button
        onClick={handleUnavailableToggle}
        disabled={inCart || pending}
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-full transition-colors',
          unavailable
            ? 'bg-destructive/10 text-destructive'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          (inCart || pending) && 'opacity-30 cursor-not-allowed'
        )}
        aria-label={unavailable ? 'סמן כזמין' : 'סמן כלא זמין'}
        title={unavailable ? 'סמן כזמין' : 'לא זמין'}
      >
        <AlertCircle className="h-4 w-4" />
      </button>

      {/* Delete button */}
      <button
        onClick={handleDelete}
        disabled={pending}
        className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
        aria-label="מחק"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  )
}


'use client'

import { useTransition, useState, useRef, useCallback } from 'react'
import { Trash2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'
import type { Product, Category } from '@/lib/types'
import { setInCart, setUnavailable, deleteProduct, updateProduct } from '@/app/actions/products'

const SWIPE_CONFIRM_PX = 96  // distance to trigger delete
const SWIPE_PEEK_PX = 56     // how far the red layer is revealed at confirm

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
  const [editing, setEditing] = useState(false)
  const [editValue, setEditValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  // Swipe-to-delete state
  const [swipeX, setSwipeX] = useState(0)
  const [swiping, setSwiping] = useState(false)
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  const swipeAxisLocked = useRef<'h' | 'v' | null>(null)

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

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    // Only handle single-finger touch; ignore mouse on desktop
    if (e.pointerType === 'mouse') return
    swipeStart.current = { x: e.clientX, y: e.clientY }
    swipeAxisLocked.current = null
  }, [])

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!swipeStart.current) return
    const dx = e.clientX - swipeStart.current.x
    const dy = e.clientY - swipeStart.current.y

    // Lock axis on first significant movement
    if (!swipeAxisLocked.current) {
      if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return
      swipeAxisLocked.current = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'
    }

    if (swipeAxisLocked.current !== 'h') return

    // RTL: swipe right (positive dx) reveals the delete layer
    const clamped = Math.max(0, Math.min(dx, SWIPE_CONFIRM_PX + 20))
    if (clamped > 0) {
      e.preventDefault()
      setSwiping(true)
      setSwipeX(clamped)
    }
  }, [])

  const handlePointerUp = useCallback(() => {
    if (!swipeStart.current) return
    swipeStart.current = null
    swipeAxisLocked.current = null

    if (swipeX >= SWIPE_CONFIRM_PX) {
      // Snap to peek position, then delete
      setSwipeX(SWIPE_PEEK_PX)
      setSwiping(false)
      handleDelete()
    } else {
      // Snap back
      setSwipeX(0)
      setSwiping(false)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swipeX])

  function handleNameEditStart() {
    if (pending || inCart) return
    setEditValue(product.name)
    setEditing(true)
  }

  function handleNameSave() {
    const trimmed = editValue.trim()
    setEditing(false)
    if (!trimmed || trimmed === product.name) return
    const prevName = product.name
    startTransition(async () => {
      onOptimisticUpdate(product.id, { name: trimmed })
      const result = await updateProduct(product.id, { name: trimmed })
      if (!result.success) {
        onOptimisticUpdate(product.id, { name: prevName })
        toast.error(result.error)
      }
    })
  }

  function handleNameKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.currentTarget.blur()
    } else if (e.key === 'Escape') {
      setEditing(false)
    }
  }

  return (
    <div className="relative overflow-hidden">
      {/* Delete layer revealed by swipe */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 start-0 flex items-center justify-start bg-destructive ps-4"
        style={{ width: `${SWIPE_PEEK_PX}px` }}
      >
        <Trash2 className="h-5 w-5 text-destructive-foreground" />
      </div>

      {/* Row content */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          transform: `translateX(${swipeX}px)`,
          transition: swiping ? 'none' : 'transform 0.2s ease',
        }}
        className={cn(
          'relative flex items-center gap-3 px-4 py-3 bg-background transition-opacity touch-pan-y',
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
          {editing ? (
            <input
              ref={inputRef}
              autoFocus
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onBlur={handleNameSave}
              onKeyDown={handleNameKeyDown}
              onFocus={(e) => e.currentTarget.select()}
              dir="rtl"
              className="min-w-0 flex-1 border-b border-primary bg-transparent text-[15px] font-medium leading-tight outline-none placeholder:text-muted-foreground"
              maxLength={200}
            />
          ) : (
            <span
              onClick={handleNameEditStart}
              className={cn(
                'cursor-text text-[15px] font-medium leading-tight',
                inCart && 'line-through text-muted-foreground',
                !inCart && !pending && 'hover:border-b hover:border-muted-foreground'
              )}
            >
              {category?.icon && <span className="me-1 text-[14px]">{category.icon}</span>}
              {product.name}
            </span>
          )}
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

      {/* Delete button — visible on desktop only; mobile uses swipe */}
      <button
        onClick={handleDelete}
        disabled={pending}
        className="hidden md:flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
        aria-label="מחק"
      >
        <Trash2 className="h-4 w-4" />
      </button>
      </div>
    </div>
  )
}


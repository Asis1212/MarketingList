'use client'

import { useState, useOptimistic, useEffect, useRef, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ShoppingCart, ChevronDown, ChevronUp } from 'lucide-react'
import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'
import { ProductRow } from './product-row'
import { AddProductForm } from './add-product-form'
import { CompletePurchaseDialog } from './complete-purchase-dialog'
import type { Product, Category, ProductSuggestion } from '@/lib/types'
import { clearCart } from '@/app/actions/products'
import { toast } from 'sonner'

interface ShoppingListClientProps {
  initialProducts: Product[]
  categories: Category[]
  suggestions: ProductSuggestion[]
}

type OptimisticAction =
  | { type: 'update'; id: number; patch: Partial<Product> }
  | { type: 'delete'; id: number }
  | { type: 'clear-cart' }

function applyOptimistic(products: Product[], action: OptimisticAction): Product[] {
  if (action.type === 'delete') return products.filter((p) => p.id !== action.id)
  if (action.type === 'clear-cart') return products.map((p) => p.status === 'in_cart' ? { ...p, status: 'pending' as const } : p)
  return products.map((p) => (p.id === action.id ? { ...p, ...action.patch } : p))
}

export function ShoppingListClient({
  initialProducts,
  categories,
  suggestions,
}: ShoppingListClientProps) {
  const router = useRouter()
  const [products, dispatchOptimistic] = useOptimistic(initialProducts, applyOptimistic)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [collapsedCats, setCollapsedCats] = useState<Set<number | null>>(new Set())
  const [isClearPending, startClearTransition] = useTransition()
  const versionRef = useRef<string | null>(null)

  useEffect(() => {
    async function checkVersion() {
      try {
        const res = await fetch('/api/list-version')
        if (!res.ok) return
        const { version } = await res.json() as { version: string }
        if (versionRef.current === null) {
          versionRef.current = version
          return
        }
        if (version !== versionRef.current) {
          versionRef.current = version
          router.refresh()
        }
      } catch {
        // network error — ignore silently
      }
    }

    // Refresh on window focus
    const onFocus = () => checkVersion()
    window.addEventListener('focus', onFocus)

    // Poll every 10 seconds while tab is visible
    const interval = setInterval(() => {
      if (!document.hidden) checkVersion()
    }, 10_000)

    return () => {
      window.removeEventListener('focus', onFocus)
      clearInterval(interval)
    }
  }, [router])

  function toggleCollapse(catId: number | null) {
    setCollapsedCats((prev) => {
      const next = new Set(prev)
      if (next.has(catId)) { next.delete(catId) } else { next.add(catId) }
      return next
    })
  }

  function handleOptimisticUpdate(id: number, patch: Partial<Product>) {
    dispatchOptimistic({ type: 'update', id, patch })
  }

  function handleOptimisticDelete(id: number) {
    dispatchOptimistic({ type: 'delete', id })
  }

  function handleClearCart() {
    startClearTransition(async () => {
      dispatchOptimistic({ type: 'clear-cart' })
      const result = await clearCart()
      if (!result.success) toast.error(result.error)
    })
  }

  const sortedCategories = [...categories].sort((a, b) => a.sortOrder - b.sortOrder)
  const catMap = new Map(categories.map((c) => [c.id, c]))

  const grouped = new Map<number | null, Product[]>()
  for (const p of products) {
    const key = p.categoryId
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key)!.push(p)
  }

  for (const [, items] of grouped) {
    items.sort((a, b) => {
      const rank = (s: Product['status']) =>
        s === 'pending' ? 0 : s === 'unavailable' ? 1 : 2
      return rank(a.status) - rank(b.status)
    })
  }

  const cartItems = products.filter((p) => p.status === 'in_cart')
  const totalItems = products.length
  const inCartCount = cartItems.length
  const progressPct = totalItems > 0 ? (inCartCount / totalItems) * 100 : 0

  const sections: Array<{ catId: number | null; items: Product[] }> = []
  for (const cat of sortedCategories) {
    const items = grouped.get(cat.id)
    if (items?.length) sections.push({ catId: cat.id, items })
  }
  const uncategorised = grouped.get(null)
  if (uncategorised?.length) sections.push({ catId: null, items: uncategorised })

  return (
    <div className="flex flex-col gap-3">
      {/* Add item form */}
      <div className="rounded-2xl border border-border bg-card px-4 pb-4 pt-3.5 shadow-sm">
        <p className="mb-3 text-[13px] font-semibold text-muted-foreground">הוסף מוצר</p>
        <AddProductForm categories={categories} />
      </div>

      {/* Progress bar */}
      {totalItems > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-sm">
          <Progress value={progressPct} className="flex-1 h-2" />
          <span className="shrink-0 text-[13px] font-semibold tabular-nums text-muted-foreground">
            {inCartCount}/{totalItems}
          </span>
          {inCartCount > 0 && (
            <button
              type="button"
              onClick={handleClearCart}
              disabled={isClearPending}
              className="shrink-0 text-[12px] font-medium text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
            >
              נקה עגלה
            </button>
          )}
        </div>
      )}

      {/* Empty state */}
      {totalItems === 0 && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card py-16 text-center">
          <ShoppingCart className="h-9 w-9 text-muted-foreground/30" />
          <p className="text-sm text-muted-foreground">הרשימה ריקה. הוסף מוצרים למעלה.</p>
        </div>
      )}

      {/* Category sections */}
      {sections.map(({ catId, items }) => {
        const cat = catId ? catMap.get(catId) : undefined
        const label = cat ? `${cat.icon} ${cat.name}` : '📦 ללא קטגוריה'
        const collapsed = collapsedCats.has(catId)
        const doneCount = items.filter((i) => i.status === 'in_cart').length

        return (
          <div key={catId ?? 'none'} className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
            <button
              onClick={() => toggleCollapse(catId)}
              className="flex w-full items-center justify-between px-4 py-3 transition-colors hover:bg-muted/40 active:bg-muted/60"
            >
              <span className="text-sm font-semibold">{label}</span>
              <div className="flex items-center gap-2">
                {doneCount > 0 && doneCount < items.length && (
                  <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold text-primary">
                    {doneCount}/{items.length}
                  </span>
                )}
                {doneCount === items.length && items.length > 0 && (
                  <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold text-primary">
                    ✓
                  </span>
                )}
                {collapsed
                  ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  : <ChevronUp className="h-4 w-4 text-muted-foreground" />
                }
              </div>
            </button>
            {!collapsed && (
              <div className="flex flex-col divide-y divide-border/60">
                {items.map((product) => (
                  <ProductRow
                    key={product.id}
                    product={product}
                    category={cat}
                    onOptimisticUpdate={handleOptimisticUpdate}
                    onOptimisticDelete={handleOptimisticDelete}
                  />
                ))}
              </div>
            )}
          </div>
        )
      })}

      {/* Sticky "complete purchase" bar */}
      {cartItems.length > 0 && (
        <div
          className="sticky z-30 pb-1 md:bottom-4"
          style={{ bottom: 'calc(60px + env(safe-area-inset-bottom, 0px))' }}
        >
          <Button
            size="lg"
            className="w-full h-12 rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 font-semibold text-[15px]"
            onClick={() => setDialogOpen(true)}
          >
            <ShoppingCart className="me-2 h-5 w-5" />
            סיום קנייה · {inCartCount} פריטים
          </Button>
        </div>
      )}

      <CompletePurchaseDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        cartItems={cartItems}
        categories={categories}
        suggestions={suggestions}
      />
    </div>
  )
}


'use client'

import { useState, useTransition, useRef, useEffect } from 'react'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Category, ProductSuggestion } from '@/lib/types'
import { addProduct, fetchProductSuggestions } from '@/app/actions/products'

interface AddProductFormProps {
  categories: Category[]
}

export function AddProductForm({ categories }: AddProductFormProps) {
  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState<string>('')
  const [quantity, setQuantity] = useState(1)
  const [suggestions, setSuggestions] = useState<ProductSuggestion[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [pending, startTransition] = useTransition()
  const inputRef = useRef<HTMLInputElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function handleNameChange(value: string) {
    setName(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (value.trim().length < 1) {
      setSuggestions([])
      setShowSuggestions(false)
      return
    }
    debounceRef.current = setTimeout(async () => {
      const results = await fetchProductSuggestions(value)
      setSuggestions(results)
      setShowSuggestions(results.length > 0)
    }, 200)
  }

  function applySuggestion(s: ProductSuggestion) {
    setName(s.name)
    if (s.categoryId) setCategoryId(String(s.categoryId))
    setShowSuggestions(false)
    inputRef.current?.focus()
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    const catId = categoryId ? Number(categoryId) : null
    const prevName = name
    const prevQuantity = quantity
    setName('')
    setCategoryId('')
    setQuantity(1)
    setShowSuggestions(false)
    startTransition(async () => {
      const result = await addProduct(prevName.trim(), catId, prevQuantity)
      if (!result.success) toast.error(result.error)
    })
  }

  return (
    <div className="relative">
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <div className="relative">
          <Input
            ref={inputRef}
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
            onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
            placeholder="שם המוצר…"
            disabled={pending}
            className="w-full"
            autoComplete="off"
          />
          {showSuggestions && (
            <ul className="absolute start-0 end-0 top-full z-50 mt-1 max-h-48 overflow-auto rounded-md border bg-popover shadow-md">
              {suggestions.map((s) => (
                <li key={s.name}>
                  <button
                    type="button"
                    onMouseDown={() => applySuggestion(s)}
                    className="flex w-full items-center justify-between px-3 py-2 text-sm hover:bg-muted"
                  >
                    <span>{s.name}</span>
                    {s.lastUnitPrice != null && (
                      <span className="text-xs text-muted-foreground">
                        ₪{s.lastUnitPrice.toFixed(2)}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex gap-2">
          <Select value={categoryId} onValueChange={(v) => setCategoryId(v ?? '')}>
            <SelectTrigger className="flex-1">
              {categoryId
                ? (() => {
                    const cat = categories.find((c) => String(c.id) === categoryId)
                    return cat ? <span>{cat.icon} {cat.name}</span> : <SelectValue placeholder="קטגוריה" />
                  })()
                : <SelectValue placeholder="קטגוריה" />
              }
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.icon} {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="flex h-9 w-8 items-center justify-center rounded-md border text-sm hover:bg-muted"
            >
              −
            </button>
            <span className="w-6 text-center text-sm">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="flex h-9 w-8 items-center justify-center rounded-md border text-sm hover:bg-muted"
            >
              +
            </button>
          </div>

          <Button type="submit" disabled={pending || !name.trim()} size="icon" className="shrink-0">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </div>
  )
}

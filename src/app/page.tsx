import { AppHeader } from '@/components/app-header'
import { BottomNav } from '@/components/bottom-nav'
import { ShoppingListClient } from '@/components/shopping-list/shopping-list-client'
import { getList, getCategories } from '@/lib/data/products'
import { getProductSuggestions } from '@/lib/data/purchases'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const [products, categories, suggestions] = await Promise.all([
    getList(),
    getCategories(),
    getProductSuggestions(''),
  ])

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader activePath="/" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 pb-24 md:pb-8" style={{ paddingBottom: 'max(5rem, calc(60px + env(safe-area-inset-bottom, 0px) + 0.5rem))' }}>
        <ShoppingListClient
          initialProducts={products}
          categories={categories}
          suggestions={suggestions}
        />
      </main>
      <BottomNav />
    </div>
  )
}

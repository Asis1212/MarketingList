import { notFound } from 'next/navigation'
import Link from 'next/link'
import { AppHeader } from '@/components/app-header'
import { BottomNav } from '@/components/bottom-nav'
import { getPurchaseById } from '@/lib/data/purchases'
import { EditablePurchaseClient } from '@/components/history/editable-purchase-client'
import { ChevronRight } from 'lucide-react'

export default async function PurchaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const numericId = Number(id)
  if (!Number.isInteger(numericId) || numericId <= 0) notFound()
  const purchase = await getPurchaseById(numericId)
  if (!purchase) notFound()

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader activePath="/history" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 pb-24 md:pb-8">
        <div className="flex flex-col gap-3">
          {/* Back link */}
          <Link
            href="/history"
            className="flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronRight className="h-4 w-4" />
            היסטוריה
          </Link>

          <EditablePurchaseClient purchase={purchase} />
        </div>
      </main>
      <BottomNav />
    </div>
  )
}

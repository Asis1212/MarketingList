'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Copy } from 'lucide-react'
import { copyPurchaseToList } from '@/app/actions/purchases'

export function CopyToListButton({ purchaseId }: { purchaseId: number }) {
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  function handleCopy() {
    startTransition(async () => {
      const result = await copyPurchaseToList(purchaseId)
      if (result.success) {
        toast.success('הפריטים הועתקו לרשימה!')
        router.push('/')
      } else {
        toast.error(result.error)
      }
    })
  }

  return (
    <Button onClick={handleCopy} disabled={pending} className="gap-2">
      <Copy className="h-4 w-4" />
      {pending ? 'מעתיק…' : 'העתק לרשימה'}
    </Button>
  )
}

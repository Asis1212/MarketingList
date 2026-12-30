'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { AlertTriangle } from 'lucide-react'

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10">
          <AlertTriangle className="h-7 w-7 text-destructive" />
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold">משהו השתבש</h1>
          <p className="text-sm text-muted-foreground">
            אירעה שגיאה בלתי צפויה. נסה לרענן את הדף.
          </p>
        </div>
        <Button onClick={reset} className="w-full rounded-2xl">
          נסה שוב
        </Button>
      </div>
    </div>
  )
}

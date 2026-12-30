import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { SearchX } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
          <SearchX className="h-7 w-7 text-muted-foreground" />
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold">הדף לא נמצא</h1>
          <p className="text-sm text-muted-foreground">
            הקישור שגוי או שהדף הוסר.
          </p>
        </div>
        <Link href="/" className={buttonVariants({ className: 'w-full rounded-2xl' })}>
          חזרה לרשימה
        </Link>
      </div>
    </div>
  )
}

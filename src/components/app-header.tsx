import Link from 'next/link'
import { ShoppingCart, History } from 'lucide-react'
import { cn } from '@/lib/utils'
import { UserMenu } from '@/components/user-menu'
import { verifySession } from '@/lib/auth'

interface AppHeaderProps {
  activePath: string
}

export async function AppHeader({ activePath }: AppHeaderProps) {
  const session = await verifySession()
  const displayName = session?.name ?? ''

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
        <span className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10">
            <ShoppingCart className="h-4 w-4 text-primary" />
          </span>
          רשימת קניות
        </span>
        <div className="flex items-center gap-1">
          {/* Desktop nav */}
          <nav className="hidden gap-1 md:flex">
            <Link
              href="/"
              className={cn(
                'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                activePath === '/'
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              )}
            >
              <ShoppingCart className="h-4 w-4" />
              רשימה
            </Link>
            <Link
              href="/history"
              className={cn(
                'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                activePath.startsWith('/history')
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              )}
            >
              <History className="h-4 w-4" />
              היסטוריה
            </Link>
          </nav>
          <UserMenu displayName={displayName} />
        </div>
      </div>
    </header>
  )
}

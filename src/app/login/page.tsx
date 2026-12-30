'use client'

import { useState } from 'react'
import Link from 'next/link'
import { login } from '@/app/actions/auth'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ShoppingCart } from 'lucide-react'
import { getActionErrorMessage, isRedirectError } from '@/lib/action-error'

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setPending(true)
    try {
      const formData = new FormData(e.currentTarget)
      const result = await login(formData)
      if (result?.error) setError(result.error)
    } catch (e) {
      if (isRedirectError(e)) throw e
      setError(getActionErrorMessage(e))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <ShoppingCart className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">רשימת קניות</h1>
          <p className="text-sm text-muted-foreground">הזינו את הפרטים כדי להיכנס</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="rounded-2xl border border-border bg-card px-4 pb-4 pt-3.5 shadow-sm">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="email" className="text-[13px] font-medium text-muted-foreground">
                  כתובת מייל
                </label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  inputMode="email"
                  dir="ltr"
                  disabled={pending}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="password" className="text-[13px] font-medium text-muted-foreground">
                  סיסמה
                </label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="••••••••"
                  autoComplete="current-password"
                  disabled={pending}
                  required
                />
              </div>
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <Button
            type="submit"
            disabled={pending}
            className="h-12 rounded-2xl bg-primary text-primary-foreground font-semibold text-[15px] shadow-lg shadow-primary/20 hover:bg-primary/90"
          >
            {pending ? 'נכנס…' : 'כניסה'}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          אין לך חשבון?{' '}
          <Link href="/register" className="font-medium text-primary hover:underline">
            הרשמה
          </Link>
        </p>
      </div>
    </div>
  )
}

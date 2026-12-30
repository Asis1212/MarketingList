'use client'

import { useState } from 'react'
import Link from 'next/link'
import { register } from '@/app/actions/auth'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ShoppingCart } from 'lucide-react'
import { getActionErrorMessage, isRedirectError } from '@/lib/action-error'

export default function RegisterPage() {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const formData = new FormData(e.currentTarget)
    const password = formData.get('password') as string
    const confirm = formData.get('confirmPassword') as string
    if (password !== confirm) {
      setError('הסיסמאות אינן תואמות')
      return
    }
    setPending(true)
    try {
      const result = await register(formData)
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
          <h1 className="text-xl font-semibold tracking-tight">יצירת חשבון</h1>
          <p className="text-sm text-muted-foreground">הרשמו כדי להתחיל להשתמש באפליקציה</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="rounded-2xl border border-border bg-card px-4 pb-4 pt-3.5 shadow-sm">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="displayName" className="text-[13px] font-medium text-muted-foreground">
                  שם תצוגה
                </label>
                <Input
                  id="displayName"
                  name="displayName"
                  placeholder="למשל: אלעד"
                  autoComplete="name"
                  disabled={pending}
                  required
                />
              </div>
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
                  סיסמה (לפחות 6 תווים)
                </label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="••••••••"
                  autoComplete="new-password"
                  minLength={6}
                  disabled={pending}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="confirmPassword" className="text-[13px] font-medium text-muted-foreground">
                  אימות סיסמה
                </label>
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  placeholder="••••••••"
                  autoComplete="new-password"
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
            {pending ? 'נרשם…' : 'הרשמה'}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          כבר יש לך חשבון?{' '}
          <Link href="/login" className="font-medium text-primary hover:underline">
            כניסה
          </Link>
        </p>
      </div>
    </div>
  )
}

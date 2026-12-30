'use client'

import { useState } from 'react'
import { createHousehold, joinHousehold } from '@/app/actions/auth'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Home, Users } from 'lucide-react'
import { getActionErrorMessage, isRedirectError } from '@/lib/action-error'

export default function OnboardingPage() {
  const [mode, setMode] = useState<'choose' | 'join'>('choose')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleCreate() {
    setError(null)
    setPending(true)
    try {
      const result = await createHousehold()
      if (result?.error) setError(result.error)
    } catch (e) {
      if (isRedirectError(e)) throw e
      setError(getActionErrorMessage(e))
    } finally {
      setPending(false)
    }
  }

  async function handleJoin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setPending(true)
    try {
      const formData = new FormData(e.currentTarget)
      const result = await joinHousehold(formData)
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
            <Home className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">הגדרת בית</h1>
          <p className="text-sm text-muted-foreground text-center">
            צרו בית חדש או הצטרפו לבית קיים עם קוד הזמנה
          </p>
        </div>

        {mode === 'choose' && (
          <div className="flex flex-col gap-3">
            <button
              onClick={handleCreate}
              disabled={pending}
              className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 text-start shadow-sm transition-colors hover:bg-muted disabled:opacity-50"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                <Home className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium">יצירת בית חדש</p>
                <p className="text-sm text-muted-foreground">אתם הראשונים — פתחו בית חדש</p>
              </div>
            </button>

            <button
              onClick={() => setMode('join')}
              disabled={pending}
              className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 text-start shadow-sm transition-colors hover:bg-muted disabled:opacity-50"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium">הצטרפות לבית קיים</p>
                <p className="text-sm text-muted-foreground">הזינו קוד הזמנה מבן הזוג</p>
              </div>
            </button>

            {error && (
              <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
        )}

        {mode === 'join' && (
          <form onSubmit={handleJoin} className="flex flex-col gap-3">
            <div className="rounded-2xl border border-border bg-card px-4 pb-4 pt-3.5 shadow-sm">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="code" className="text-[13px] font-medium text-muted-foreground">
                  קוד הזמנה (6 תווים)
                </label>
                <Input
                  id="code"
                  name="code"
                  placeholder="ABCD12"
                  maxLength={6}
                  autoCapitalize="characters"
                  autoComplete="off"
                  dir="ltr"
                  className="text-center tracking-widest uppercase font-mono text-lg"
                  disabled={pending}
                  required
                />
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
              {pending ? 'מצטרף…' : 'הצטרפות'}
            </Button>

            <button
              type="button"
              onClick={() => { setMode('choose'); setError(null) }}
              className="text-sm text-muted-foreground hover:text-foreground text-center"
            >
              חזרה
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

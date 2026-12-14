'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { logout, createInvite } from '@/app/actions/auth'
import { Button } from '@/components/ui/button'
import { ArrowRight, Copy, LogOut, RefreshCw, Users } from 'lucide-react'
import type { HouseholdMember } from '@/lib/types'
import { toast } from 'sonner'

interface Props {
  userId: number
  displayName: string
  householdId: number
  members: HouseholdMember[]
}

export function SettingsClient({ displayName, members }: Props) {
  const router = useRouter()
  const [inviteCode, setInviteCode] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleGenerateCode() {
    startTransition(async () => {
      const result = await createInvite()
      if (result.success) {
        setInviteCode(result.data.code)
      } else {
        toast.error(result.error)
      }
    })
  }

  function handleCopy() {
    if (!inviteCode) return
    navigator.clipboard.writeText(inviteCode)
    toast.success('הקוד הועתק')
  }

  return (
    <div className="mx-auto max-w-md px-4 py-8 flex flex-col gap-6">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="rounded-xl"
          onClick={() => router.back()}
          aria-label="חזרה"
        >
          <ArrowRight className="h-5 w-5" />
        </Button>
        <h1 className="text-xl font-semibold">הגדרות</h1>
      </div>

      {/* Profile */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          פרופיל
        </h2>
        <p className="font-medium">{displayName}</p>
      </section>

      {/* Household members */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          <Users className="h-4 w-4" />
          חברי הבית
        </h2>
        <ul className="flex flex-col gap-2">
          {members.map((m) => (
            <li key={m.id} className="flex items-center justify-between">
              <div>
                <p className="font-medium">{m.user.displayName}</p>
                <p className="text-sm text-muted-foreground dir-ltr text-start">{m.user.email}</p>
              </div>
              {m.role === 'owner' && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                  מנהל
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* Invite */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          הזמנת בן/בת זוג
        </h2>
        <p className="mb-3 text-sm text-muted-foreground">
          צרו קוד הזמנה ושתפו עם בן/בת הזוג. הקוד תקף 7 ימים.
        </p>
        {inviteCode ? (
          <div className="flex items-center gap-2">
            <span className="flex-1 rounded-xl border border-border bg-muted px-3 py-2 text-center font-mono text-xl tracking-widest">
              {inviteCode}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="rounded-xl"
              onClick={handleCopy}
            >
              <Copy className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="rounded-xl"
              onClick={handleGenerateCode}
              disabled={isPending}
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <Button
            variant="outline"
            className="w-full rounded-xl"
            onClick={handleGenerateCode}
            disabled={isPending}
          >
            {isPending ? 'יוצר קוד…' : 'יצירת קוד הזמנה'}
          </Button>
        )}
      </section>

      {/* Logout */}
      <Button
        variant="outline"
        className="w-full rounded-2xl h-12 text-destructive border-destructive/30 hover:bg-destructive/10"
        onClick={() => startTransition(() => logout())}
        disabled={isPending}
      >
        <LogOut className="h-4 w-4 me-2" />
        התנתקות
      </Button>
    </div>
  )
}

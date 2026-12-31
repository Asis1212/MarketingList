'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { logout, createInvite, changePassword, updateDisplayName, removeMember, leaveHousehold, deleteAccount } from '@/app/actions/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { ArrowRight, Copy, LogOut, RefreshCw, Trash2, Users, ChevronDown } from 'lucide-react'
import type { HouseholdMember } from '@/lib/types'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { ThemeToggle } from '@/components/settings/theme-toggle'

interface Props {
  userId: number
  displayName: string
  householdId: number
  members: HouseholdMember[]
}

export function SettingsClient({ userId, displayName, members: initialMembers }: Props) {
  const router = useRouter()
  const [inviteCode, setInviteCode] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [pwError, setPwError] = useState<string | null>(null)
  const [nameValue, setNameValue] = useState(displayName)
  const [nameError, setNameError] = useState<string | null>(null)
  const [members, setMembers] = useState(initialMembers)
  const [memberToRemove, setMemberToRemove] = useState<HouseholdMember | null>(null)
  const [showLeaveDialog, setShowLeaveDialog] = useState(false)
  const [dangerOpen, setDangerOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const nameChanged = nameValue.trim() !== displayName

  const viewerIsOwner = members.find((m) => m.userId === userId)?.role === 'owner'

  function handleSubmitDisplayName(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setNameError(null)
    const formData = new FormData(e.currentTarget)
    startTransition(async () => {
      const result = await updateDisplayName(formData)
      if (result.success) {
        toast.success('השם עודכן')
      } else {
        setNameError(result.error)
      }
    })
  }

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

  function handlePasswordChange(e: React.ChangeEvent<HTMLInputElement>) {
    setPwForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setPwError(null)
  }

  function handleSubmitPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    startTransition(async () => {
      const result = await changePassword(formData)
      if (result.success) {
        toast.success('הסיסמה שונתה בהצלחה')
        setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
        setPwError(null)
      } else {
        setPwError(result.error)
      }
    })
  }

  function handleConfirmRemove() {
    if (!memberToRemove) return
    const formData = new FormData()
    formData.set('userId', String(memberToRemove.userId))
    startTransition(async () => {
      const result = await removeMember(formData)
      if (result.success) {
        setMembers((prev) => prev.filter((m) => m.userId !== memberToRemove.userId))
        toast.success(`${memberToRemove.user.displayName} הוסר מהבית`)
      } else {
        toast.error(result.error)
      }
      setMemberToRemove(null)
    })
  }

  function handleDeleteAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setDeleteError(null)
    const formData = new FormData(e.currentTarget)
    startTransition(async () => {
      const result = await deleteAccount(formData)
      if (!result.success) {
        setDeleteError(result.error)
      }
    })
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
        <form onSubmit={handleSubmitDisplayName} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="displayName" className="text-sm font-medium">שם תצוגה</label>
            <Input
              id="displayName"
              name="displayName"
              type="text"
              value={nameValue}
              onChange={(e) => { setNameValue(e.target.value); setNameError(null) }}
              className="rounded-xl"
              maxLength={50}
              required
            />
          </div>
          {nameError && (
            <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {nameError}
            </p>
          )}
          <Button
            type="submit"
            variant="outline"
            className="w-full rounded-xl"
            disabled={isPending || !nameChanged}
          >
            {isPending ? 'שומר…' : 'שמירת שם'}
          </Button>
        </form>
      </section>

      {/* Appearance */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          מראה
        </h2>
        <ThemeToggle />
      </section>

      {/* Household members */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          <Users className="h-4 w-4" />
          חברי הבית
        </h2>
        <ul className="flex flex-col gap-2">
          {members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium truncate">{m.user.displayName}</p>
                <p className="text-sm text-muted-foreground dir-ltr text-start truncate">{m.user.email}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {m.role === 'owner' && (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    מנהל
                  </span>
                )}
                {viewerIsOwner && m.userId !== userId && m.role !== 'owner' && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    onClick={() => setMemberToRemove(m)}
                    aria-label={`הסר את ${m.user.displayName}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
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

      {/* Change password */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          שינוי סיסמה
        </h2>
        <form onSubmit={handleSubmitPassword} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="currentPassword" className="text-sm font-medium">סיסמה נוכחית</label>
            <Input
              id="currentPassword"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              value={pwForm.currentPassword}
              onChange={handlePasswordChange}
              className="rounded-xl"
              required
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="newPassword" className="text-sm font-medium">סיסמה חדשה</label>
            <Input
              id="newPassword"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              value={pwForm.newPassword}
              onChange={handlePasswordChange}
              className="rounded-xl"
              required
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="confirmPassword" className="text-sm font-medium">אימות סיסמה חדשה</label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={pwForm.confirmPassword}
              onChange={handlePasswordChange}
              className="rounded-xl"
              required
            />
          </div>
          {pwError && (
            <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {pwError}
            </p>
          )}
          <Button
            type="submit"
            variant="outline"
            className="w-full rounded-xl"
            disabled={isPending}
          >
            {isPending ? 'שומר…' : 'שמירת סיסמה חדשה'}
          </Button>
        </form>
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

      {!viewerIsOwner && (
        <Button
          variant="ghost"
          className="w-full rounded-2xl h-12 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
          onClick={() => setShowLeaveDialog(true)}
          disabled={isPending}
        >
          עזוב את הבית
        </Button>
      )}

      {/* Danger zone — delete account */}
      <div className="mt-2">
        <button
          type="button"
          onClick={() => { setDangerOpen((o) => !o); setDeleteError(null); setDeletePassword('') }}
          className="flex w-full items-center justify-between rounded-2xl px-4 py-3 text-sm text-destructive/70 hover:bg-destructive/5 transition-colors"
          aria-expanded={dangerOpen}
        >
          <span className="font-medium">מחיקת חשבון</span>
          <ChevronDown className={cn('h-4 w-4 transition-transform', dangerOpen && 'rotate-180')} />
        </button>

        {dangerOpen && (
          <div className="mt-1 rounded-2xl border border-destructive/20 bg-destructive/5 p-4">
            <p className="mb-3 text-sm text-muted-foreground leading-relaxed">
              פעולה זו אינה הפיכה. כל הנתונים שלך יימחקו לצמיתות.
            </p>
            <form onSubmit={handleDeleteAccount} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="deletePassword" className="text-sm font-medium">
                  סיסמה לאישור
                </label>
                <Input
                  id="deletePassword"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={deletePassword}
                  onChange={(e) => { setDeletePassword(e.target.value); setDeleteError(null) }}
                  className="rounded-xl"
                  required
                />
              </div>
              {deleteError && (
                <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {deleteError}
                </p>
              )}
              <Button
                type="submit"
                variant="destructive"
                className="w-full rounded-xl"
                disabled={isPending || !deletePassword}
              >
                {isPending ? 'מוחק…' : 'מחק חשבון לצמיתות'}
              </Button>
            </form>
          </div>
        )}
      </div>

      {/* Remove member confirmation dialog */}
      <Dialog open={!!memberToRemove} onOpenChange={(open) => { if (!open) setMemberToRemove(null) }}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>הסרת חבר מהבית</DialogTitle>
            <DialogDescription>
              {memberToRemove
                ? `האם להסיר את ${memberToRemove.user.displayName} מהבית? הם יאבדו גישה לרשימה באופן מיידי.`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row-reverse gap-2 sm:justify-start">
            <Button
              variant="destructive"
              className="rounded-xl"
              onClick={handleConfirmRemove}
              disabled={isPending}
            >
              {isPending ? 'מסיר…' : 'הסר'}
            </Button>
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => setMemberToRemove(null)}
              disabled={isPending}
            >
              ביטול
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Leave household confirmation dialog */}
      <Dialog open={showLeaveDialog} onOpenChange={(open) => { if (!open) setShowLeaveDialog(false) }}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>עזיבת הבית</DialogTitle>
            <DialogDescription>
              אתה עומד לעזוב את הבית. תוכל להצטרף לבית אחר או ליצור בית חדש לאחר מכן.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row-reverse gap-2 sm:justify-start">
            <Button
              variant="destructive"
              className="rounded-xl"
              onClick={() => startTransition(async () => {
                const result = await leaveHousehold()
                if (!result.success) toast.error(result.error)
              })}
              disabled={isPending}
            >
              {isPending ? 'עוזב…' : 'עזוב'}
            </Button>
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => setShowLeaveDialog(false)}
              disabled={isPending}
            >
              ביטול
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

import { redirect } from 'next/navigation'
import { verifySession } from '@/lib/auth'
import { getAuthRepo } from '@/lib/repo'
import { SettingsClient } from '@/components/settings/settings-client'

export default async function SettingsPage() {
  const session = await verifySession()
  if (!session || !session.householdId) redirect('/login')

  const authRepo = await getAuthRepo()
  const members = await authRepo.getHouseholdMembers(session.householdId)

  return (
    <SettingsClient
      userId={session.userId}
      displayName={session.name}
      householdId={session.householdId}
      members={members}
    />
  )
}

import { NextResponse } from 'next/server'
import { verifySession } from '@/lib/auth'
import { getRepo } from '@/lib/repo'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await verifySession()
  if (!session || !session.householdId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const repo = await getRepo()
  const version = await repo.getListVersion(session.householdId)
  return NextResponse.json({ version })
}

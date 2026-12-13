import { NextResponse } from 'next/server'
import { verifySession } from '@/lib/auth'
import { getRepo } from '@/lib/repo'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await verifySession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const repo = await getRepo()
  const version = await repo.getListVersion()
  return NextResponse.json({ version })
}

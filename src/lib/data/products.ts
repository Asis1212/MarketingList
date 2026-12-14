import { getRepo } from '@/lib/repo'
import { verifySession } from '@/lib/auth'
import type { Product, Category } from '@/lib/types'

async function requireHouseholdId(): Promise<number | null> {
  const session = await verifySession()
  return session?.householdId ?? null
}

export async function getList(): Promise<Product[]> {
  const householdId = await requireHouseholdId()
  if (!householdId) return []
  const repo = await getRepo()
  return repo.getList(householdId)
}

export async function getCategories(): Promise<Category[]> {
  const repo = await getRepo()
  return repo.getCategories()
}

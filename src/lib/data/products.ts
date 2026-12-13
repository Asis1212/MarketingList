import { getRepo } from '@/lib/repo'
import type { Product, Category } from '@/lib/types'

export async function getList(): Promise<Product[]> {
  const repo = await getRepo()
  return repo.getList()
}

export async function getCategories(): Promise<Category[]> {
  const repo = await getRepo()
  return repo.getCategories()
}

import { getRepo } from '@/lib/repo'
import type { Product, Category } from '@/lib/types'

export async function getList(): Promise<Product[]> {
  return getRepo().getList()
}

export async function getCategories(): Promise<Category[]> {
  return getRepo().getCategories()
}

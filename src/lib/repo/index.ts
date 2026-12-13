import type { ShoppingRepository } from './types'
import { MockRepository } from './mock-repo'

let _repo: ShoppingRepository | null = null

export async function getRepo(): Promise<ShoppingRepository> {
  if (_repo) return _repo
  const source = process.env.DATA_SOURCE ?? 'mock'
  if (source === 'mock') {
    _repo = new MockRepository()
    return _repo
  }
  if (source === 'db') {
    const { DbRepository } = await import('./db-repo')
    _repo = new DbRepository() as ShoppingRepository
    return _repo
  }
  throw new Error(`Unknown DATA_SOURCE: ${source}`)
}

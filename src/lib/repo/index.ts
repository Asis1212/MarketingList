import type { ShoppingRepository, AuthRepository } from './types'
import { MockRepository, MockAuthRepository } from './mock-repo'

let _repo: ShoppingRepository | null = null
let _authRepo: AuthRepository | null = null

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

export async function getAuthRepo(): Promise<AuthRepository> {
  if (_authRepo) return _authRepo
  const source = process.env.DATA_SOURCE ?? 'mock'
  if (source === 'mock') {
    _authRepo = new MockAuthRepository()
    return _authRepo
  }
  const { DbAuthRepository } = await import('./db-repo')
  return new DbAuthRepository()
}

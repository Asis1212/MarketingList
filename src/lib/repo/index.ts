import type { ShoppingRepository } from './types'
import { MockRepository } from './mock-repo'

let _repo: ShoppingRepository | null = null

export function getRepo(): ShoppingRepository {
  if (_repo) return _repo!
  const source = process.env.DATA_SOURCE ?? 'mock'
  if (source === 'mock') {
    _repo = new MockRepository()
    return _repo!
  }
  if (source === 'db') {
    const { DbRepository } = require('./db-repo')
    _repo = new DbRepository() as ShoppingRepository
    return _repo!
  }
  throw new Error(`Unknown DATA_SOURCE: ${source}`)
}

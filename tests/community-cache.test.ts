import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  LEADERBOARD_KEY,
  ME_KEY,
  clearCommunityCache,
  isLeaderboard,
  readCached,
  readMe,
  writeCached,
  writeMe,
  type CacheStore
} from '../src/community/cache.ts'

function memoryStore(): CacheStore & { map: Map<string, string> } {
  const map = new Map<string, string>()
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k)
  }
}

const board = {
  leaders: [{ rank: 1, nickname: 'DAT', points: 10, reportCount: 0, level: 'Lính mới', vehicle: null }],
  vehicles: null
}
const profile = { nickname: 'DAT', points: 10, level: 'Lính mới', badges: [] }

describe('community display cache', () => {
  it('round-trips the leaderboard with its save time', () => {
    const store = memoryStore()
    writeCached(LEADERBOARD_KEY, board, 1234, store)
    assert.deepEqual(readCached(LEADERBOARD_KEY, isLeaderboard, store), { data: board, at: 1234 })
  })

  it('ignores corrupt or wrongly shaped entries', () => {
    const store = memoryStore()
    store.setItem(LEADERBOARD_KEY, '{not json')
    assert.equal(readCached(LEADERBOARD_KEY, isLeaderboard, store), null)
    store.setItem(LEADERBOARD_KEY, JSON.stringify({ v: 1, at: 1, data: { leaders: [{ rank: '1' }], vehicles: null } }))
    assert.equal(readCached(LEADERBOARD_KEY, isLeaderboard, store), null)
    store.setItem(LEADERBOARD_KEY, JSON.stringify({ v: 2, at: 1, data: board }))
    assert.equal(readCached(LEADERBOARD_KEY, isLeaderboard, store), null)
  })

  it('only returns the saved profile to the same account', () => {
    const store = memoryStore()
    writeMe('uid-a', profile, [{ stationId: 's1' }], 1, store)
    assert.deepEqual(readMe('uid-a', store)?.profile, profile)
    assert.equal(readMe('uid-b', store), null)
  })

  it('clears profile and leaderboard on sign-out', () => {
    const store = memoryStore()
    writeMe('uid-a', profile, [], 1, store)
    writeCached(LEADERBOARD_KEY, board, 1, store)
    clearCommunityCache(store)
    assert.equal(store.map.has(ME_KEY), false)
    assert.equal(store.map.has(LEADERBOARD_KEY), false)
  })

  it('survives a storage that throws', () => {
    const broken: CacheStore = {
      getItem: () => { throw new Error('denied') },
      setItem: () => { throw new Error('quota') },
      removeItem: () => { throw new Error('denied') }
    }
    assert.doesNotThrow(() => writeCached(LEADERBOARD_KEY, board, 1, broken))
    assert.equal(readCached(LEADERBOARD_KEY, isLeaderboard, broken), null)
    assert.doesNotThrow(() => clearCommunityCache(broken))
  })
})

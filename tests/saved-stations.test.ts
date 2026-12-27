import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyChanges, parseSaved, startSync, toggleLocal } from '../src/utils/savedStations.ts'

test('legacy and guest saves merge once without reviving remote removals on restart', () => {
  const initial = startSync(parseSaved(['local', 'local', 123]), 'alice')
  const ids = applyChanges(['cloud'], initial.pending)
  assert.deepEqual(ids, ['cloud', 'local'])
  const cache = { ...initial, ids, pending: [] }
  const resumed = startSync(parseSaved(cache), 'alice')
  assert.deepEqual(applyChanges(['cloud'], resumed.pending), ['cloud'])
  const guest = toggleLocal(cache, 'guest', false)
  assert.deepEqual(startSync(guest, 'alice').pending, [['guest', true]])
  assert.deepEqual(startSync(guest, 'bob').ids, ['guest'])
})

test('offline changes survive restart and only affect their own account', () => {
  const initial = parseSaved({ ids: ['old'], owner: 'alice' })
  const remove = toggleLocal(initial, 'old', true)
  const add = toggleLocal(remove, 'new', true)
  const resumed = startSync(parseSaved(JSON.parse(JSON.stringify(add))), 'alice')
  assert.deepEqual(applyChanges(['old', 'other'], resumed.pending), ['other', 'new'])
  assert.deepEqual(startSync(add, 'bob').pending, [])
  assert.deepEqual(startSync(add, 'bob').ids, [])
})

test('rapid toggles leave the last intent pending and keep unrelated changes', () => {
  let local = startSync(parseSaved([]), 'alice')
  for (const id of ['a', 'a', 'b', 'a', 'b']) local = toggleLocal(local, id, true)
  assert.deepEqual(local.pending, [['a', true], ['b', false]])
  assert.deepEqual(applyChanges(['b', 'c'], local.pending), ['c', 'a'])
  assert.deepEqual(local.ids, ['a'])
})

test('signing out keeps local bookmarks without propagating offline guest removals', () => {
  const local = parseSaved({ ids: ['private'], owner: 'alice' })
  const guest = toggleLocal(local, 'private', false)
  assert.deepEqual(guest.ids, [])
  assert.deepEqual(startSync(guest, 'alice').pending, [])
  assert.deepEqual(parseSaved({ ids: false, pending: [null, ['x', 1]] }).pending, [])
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { parseVisit, visitVehicles, visitVehicle } from '../src/community/visits.ts'
import { saveVisit, readVisits, removeVisit } from '../server/visits.ts'
import { deleteAccount } from '../server/community.ts'
import { createTestDb } from './helpers/d1.ts'

const user = { uid: 'private-id', name: 'Name', provider: 'google.com', authTime: Math.floor(Date.now()/1000) }
const visit = { vehicle: 'wuling-bingo', payment: 'VETC', access: 'yes' } as const

test('accept only preset visit values and strip extra identity fields', () => {
  assert.deepEqual(parseVisit({ ...visit, uid: 'other' }), visit)
  for (const value of [null, {}, { vehicle: 'xyz' }, { payment: 'custom' }, { access: '__proto__' }]) {
    assert.equal(parseVisit(value && Object.keys(value).length ? { ...visit, ...value } : value), null)
  }
})

test('one visit per user and station, private ownership, withdrawal and account deletion', async t => {
  const db = createTestDb()
  t.after(db.close)
  const { env } = db
  await saveVisit(env, user, 'st-1', visit)
  const changed = { ...visit, access: 'ask' } as const
  await saveVisit(env, user, 'st-1', changed)
  const data = await readVisits(env, 'st-1')
  assert.equal(data.mine, null)
  assert.deepEqual(data.recent, [{ ...changed, day: data.recent[0].day }])
  assert.deepEqual((await readVisits(env, 'st-1', user.uid)).mine, changed)
  assert.equal((await readVisits(env, 'st-2')).recent.length, 0)
  await saveVisit(env, { ...user, uid: 'different' }, 'st-1', visit)
  assert.equal((await readVisits(env, 'st-1')).recent.length, 2)
  await removeVisit(env, 'different', 'st-1')
  assert.equal((await readVisits(env, 'st-1')).recent.length, 1)
  await deleteAccount(env, user.uid)
  assert.equal((await readVisits(env, 'st-1')).recent.length, 0)
})

test('limit new stations without blocking corrections', async t => {
  const db = createTestDb()
  t.after(db.close)
  for (let i = 0; i < 20; i++) await saveVisit(db.env, user, 'st-' + i, visit)
  await assert.rejects(saveVisit(db.env, user, 'st-20', visit), /20 trạm/)
  await saveVisit(db.env, user, 'st-0', visit)
})

test('grouped profiles can specify a model for a single charge', () => {
  assert.equal(new Set(visitVehicles.map(v => v.id)).size, visitVehicles.length)
  assert.equal(visitVehicle('byd-seal')?.label, 'BYD Seal')
  assert.ok(parseVisit({ ...visit, vehicle: 'byd-seal' }))
  assert.ok(!visitVehicle('byd')?.label.includes('Seal'))
})

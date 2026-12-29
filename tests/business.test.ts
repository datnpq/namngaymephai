import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createTestDb } from './helpers/d1.ts'
import { listings, myClaims, changeClaim } from '../server/claims.ts'
import { moderate } from '../scripts/review-places.mjs'
import { pilot } from '../src/community/pilot.ts'
import { proofPage, validHours } from '../src/community/business.ts'
import { deleteAccount } from '../server/community.ts'
import type { Place, Station } from '../src/types.ts'

const a = { uid:'owner-test', name:'Owner', authTime:1000, provider:null }
const b = { ...a, uid:'other-test' }
const ids = [...pilot.keys()]
const place = ids[0]
const claim = { place, action:'claim', proof:'https://example.org/store', consent:true,
  photo:readFileSync('public/pilot/cf1.jpg').toString('base64') }

test('pilot contains 25 cafes and 25 eateries with public charging and illustrated covers', () => {
  assert.equal(pilot.size,50)
  const sites: Station[] = JSON.parse(readFileSync('public/data/stations.json','utf8')).stations
  for (const key of ['cafes','food']) {
    const all: Place[] = JSON.parse(readFileSync('public/data/'+key+'.json','utf8')).places
    const rows = all.filter(p => pilot.has(p.id))
    assert.equal(rows.length,25)
    for (const p of rows) {
      const info = pilot.get(p.id)!
      assert.equal(p.name, info.name)
      assert.equal(p.address, info.address)
      assert.equal(p.district, info.district)
      assert.match(p.address!, /^[^,]+, phường [^,]+, TP\. Hồ Chí Minh$/)
      assert.doesNotMatch(p.address!, /Hũư|Xis|Ð|yên thế Yên/i)
      assert.match(p.province ?? '',/Hồ Chí Minh/)
      assert.ok(p.nearStationKm! <= 0.3)
      assert.equal(sites.find(s => s.id === p.nearStationId)?.type,'Công cộng')
      assert.ok(readFileSync('public/pilot/'+info.photo+'.jpg').length > 1000)
    }
  }
})

test('claims are private, reviewed once, scoped to the owner and revocable',async t => {
  const db = createTestDb()
  t.after(db.close)
  const {env} = db
  const [one] = await changeClaim(env,a,{...claim,status:'verified'})
  assert.equal(one.status,'pending')
  assert.deepEqual(await listings(env),[])
  assert.deepEqual(await myClaims(env,b.uid),[])
  await assert.rejects(changeClaim(env,a,claim))
  await changeClaim(env,b,claim)
  assert.equal(db.rows(moderate('approve',one.id,'LR-00000000-0000')).length,0)
  assert.equal(db.rows(moderate('approve',one.id,one.challenge)).length,1)
  assert.equal((await myClaims(env,b.uid))[0].status,'rejected')
  assert.deepEqual(await listings(env),[{id:one.id,place,hours:''}])
  await assert.rejects(changeClaim(env,b,claim))
  const hours = {action:'hours',place,id:one.id,hours:'09:00–21:00'}
  await assert.rejects(changeClaim(env,b,hours))
  await changeClaim(env,a,hours)
  assert.equal((await listings(env))[0].hours,hours.hours)
  db.rows(moderate('revoke',one.id))
  assert.deepEqual(await listings(env),[])
  assert.equal(db.rows("SELECT id FROM place_claims WHERE photo<>'' OR proof<>''").length,0)
  await assert.rejects(changeClaim(env,a,hours))
})

test('rejects unsupported places, bad proofs, invalid pictures and excess claims',async t => {
  const db = createTestDb()
  t.after(db.close)
  const {env} = db
  for (const data of [{place:'bad'}, {proof:'javascript:1'}, {consent:false}, {photo:'abcd'}, {action:'approve'}])
    await assert.rejects(changeClaim(env,a,{...claim,...data}))
  assert.equal(proofPage('https://example.org/?secret=abc'),null)
  assert.equal(validHours('24:00–28:00'),false)
  const [first] = await changeClaim(env,a,claim)
  const cancel = {id:first.id,place,action:'cancel'}
  await assert.rejects(changeClaim(env,b,cancel))
  await changeClaim(env,a,cancel)
  assert.equal(db.rows(moderate('approve',first.id,first.challenge)).length,0)
  const [second] = await changeClaim(env,a,claim)
  db.rows(moderate('reject',second.id))
  const [third] = await changeClaim(env,a,claim)
  await assert.rejects(changeClaim(env,a,{...claim,place:ids[1]}))
  db.rows(moderate('approve',third.id,third.challenge))
  await deleteAccount(env,a.uid)
  assert.deepEqual(await listings(env),[])
  assert.equal(db.rows('SELECT id FROM place_claims').length,0)
})

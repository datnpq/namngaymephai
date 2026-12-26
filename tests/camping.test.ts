import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createTestDb } from './helpers/d1.ts'
import { deleteAccount, ensureUser, memberProfile, publicProfile } from '../server/community.ts'
import { readCamp, saveCamp } from '../server/camping.ts'
import { blankReport, parseCamp, supported, campStatus } from '../src/community/camping.ts'
import { campIds } from '../server/campIds.ts'
import { campCandidates, planNight, type LegRoute } from '../src/utils/camping.ts'
import type { Place } from '../src/types.ts'

const a = { uid:'camp-a', name:'Nguyễn An', authTime:1000, provider:null }
const b = { ...a, uid:'camp-b' }
const report = { ...blankReport, parking:'yes', sleeping:'no' } as const
const route: LegRoute = { coordinates:[[106,11],[106.2,11]], distanceMeters:20000 }
const site = { id:'test', kind:'camping', lat:11, lng:106.1, tags:['Camping'] } as Place

test('Camping catalog has stable unique IDs, source links and coordinates', () => {
  const rows: Place[] = JSON.parse(readFileSync('public/data/camping.json','utf8')).places
  assert.equal(rows.length,campIds.size)
  assert.deepEqual(new Set(rows.map(p=>p.id)),campIds)
  for (const p of rows) {
    assert.match(p.sourcePath!,/^https:\/\//)
    assert.ok(p.lat>8 && p.lat<24 && p.lng>102 && p.lng<110)
  }
})

test('Camping only accepts structured, meaningful reports', () => {
  for (const r of [null,{},blankReport,{...report,road:'ask'},{...report,uid:'fake'},{...report,tent:'constructor'}])
    assert.equal(parseCamp(r),null)
  assert.deepEqual(parseCamp(report),report)
})

test('Camping distinguishes parking from sleeping, handles edits, conflicting votes and deletion', async t => {
  const db = createTestDb()
  t.after(db.close)
  const {env} = db
  await saveCamp(env,a,site.id,report)
  await saveCamp(env,a,site.id,report)
  await saveCamp(env,b,site.id,report)
  const data = await readCamp(env)
  assert.equal(data.mine,null)
  assert.ok(!JSON.stringify(data).includes(a.uid))
  const f = data.facts[site.id]
  assert.equal(f.reports,2)
  assert.ok(supported(f,'parking'))
  assert.equal(campCandidates(route,[{...site,campFacts:f}],3,'car').length,0)
  assert.equal(campCandidates(route,[{...site,campFacts:f}],3,'tent').length,1)
  await saveCamp(env,b,site.id,{...report,sleeping:'yes'})
  assert.equal(campStatus((await readCamp(env)).facts[site.id],'sleeping'),'Ý kiến khác nhau')
  await deleteAccount(env,b.uid)
  assert.equal((await readCamp(env)).facts[site.id].reports,1)
  await env.DB.prepare('DELETE FROM camp_reports WHERE uid=?').bind(a.uid).run()
  await saveCamp(env,a,site.id,report)
  assert.equal(publicProfile(await ensureUser(env,a)).points,5)
  await env.DB.prepare('UPDATE camp_reports SET updated_at=1').run()
  assert.deepEqual((await readCamp(env)).facts,{})
  assert.deepEqual((await readCamp(env,site.id,a.uid)).mine,report)
})

test('Camping checks daily cap and bans', async t => {
  const db = createTestDb()
  t.after(db.close)
  const {env} = db
  for(let i=0;i<10;i++) await saveCamp(env,a,String(i),report)
  await saveCamp(env,a,'1',report)
  const mine = await memberProfile(env, await ensureUser(env, a))
  const other = await memberProfile(env, await ensureUser(env, b))
  assert.equal(mine.badges.find(badge => badge.id === 'off-grid')?.earned, true)
  assert.equal(other.badges.find(badge => badge.id === 'off-grid')?.current, 0)
  await assert.rejects(saveCamp(env,a,'11',report),/10 bãi/)
  await env.DB.prepare('UPDATE users SET blocked=1').run()
  await assert.rejects(saveCamp(env,a,'1',report),/khoá/)
})

test('Camping excludes picnic and carries morning battery into the second leg', () => {
  assert.equal(campCandidates(route,[{...site,tags:['Picnic']}],3,'all').length,0)
  const plan = (drain:number) => planNight({site,before:route,after:route},[],[],
    {model:'test',range:100,start:80,reserve:15,target:80},'all',3,drain)
  const result = plan(10)
  assert.deepEqual([result.atCamp,result.morning,result.arrival],[60,50,30])
  assert.equal(plan(50).arrival,null)
})

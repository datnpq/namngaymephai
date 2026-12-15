// Chạy luồng Community trên D1 cục bộ (wrangler), không cần đăng nhập Google.
// Usage: node --experimental-strip-types scripts/community-smoke.mts
import { getPlatformProxy } from 'wrangler'
import { allFacts, ensureUser, leaderboard, publicProfile, submitReport, updateProfile, vehicleStats } from '../server/community.ts'
import type { Env } from '../server/lib.ts'

const { env, dispose } = await getPlatformProxy<Env>()
try {
  await env.DB.prepare("DELETE FROM reports WHERE uid LIKE 'smoke-%'").run()
  await env.DB.prepare("DELETE FROM users WHERE uid LIKE 'smoke-%'").run()
  await env.DB.prepare("DELETE FROM station_facts WHERE station_id = 'smoke-1'").run()
  const a = { uid: 'smoke-a', name: 'Ngô Phan Quốc Đạt' }
  const b = { uid: 'smoke-b', name: 'Trần Văn Bình' }
  const r = { stationId: 'smoke-1', pillars: 2, maxKw: 60, current: 'DC' as const }
  console.log('A first report', await submitReport(env, a, r))
  console.log('facts after A', (await allFacts(env))['smoke-1'])
  console.log('A resubmits', await submitReport(env, a, { ...r, maxKw: 62 }))
  console.log('B mismatch', await submitReport(env, b, { ...r, pillars: 3 }))
  console.log('B corrects -> match', await submitReport(env, b, r))
  console.log('facts after match', (await allFacts(env))['smoke-1'])
  console.log('A', publicProfile(await ensureUser(env, a)))
  console.log('B', publicProfile(await ensureUser(env, b)))
  console.log('leaders', await leaderboard(env))

  // Xe của tôi: thưởng đúng một lần, xe chỉ hiện trên bảng xếp hạng khi bật.
  const users = ['a', 'b', 'c', 'd', 'e'].map((k) => ({ uid: `smoke-${k}`, name: `Smoke ${k.toUpperCase()}` }))
  const picks = ['wuling', 'wuling', 'byd-atto3', 'vf8', 'mg']
  for (let i = 0; i < users.length; i++) console.log('vehicle bonus', users[i].uid, await updateProfile(env, users[i], { vehicle: picks[i], vehiclePublic: i === 0 }))
  console.log('vehicle bonus again (expect 0)', await updateProfile(env, users[0], { vehicle: 'byd' }))
  console.log('profile A', publicProfile(await ensureUser(env, users[0])))
  console.log('leaders with vehicle', (await leaderboard(env)).map((l) => [l.nickname, l.points, l.vehicle]))
  console.log('fleet', JSON.stringify(await vehicleStats(env)))
  await env.DB.prepare("DELETE FROM reports WHERE uid LIKE 'smoke-%'").run()
  await env.DB.prepare("DELETE FROM users WHERE uid LIKE 'smoke-%'").run()
  await env.DB.prepare("DELETE FROM station_facts WHERE station_id = 'smoke-1'").run()
} finally {
  await dispose()
}

// Chạy luồng Community trên D1 cục bộ (wrangler), không cần đăng nhập Google.
// Usage: node --experimental-strip-types scripts/community-smoke.mts
import { getPlatformProxy } from 'wrangler'
import { allFacts, deleteAccount, ensureUser, leaderboard, publicProfile, recentReports, submitReport, updateProfile, vehicleStats } from '../server/community.ts'
import type { Env } from '../server/lib.ts'

const { env, dispose } = await getPlatformProxy<Env>()
try {
  // Báo cáo của tài khoản đã xóa mang mã ẩn danh, nên dọn theo trạm chứ không chỉ theo uid.
  await env.DB.prepare("DELETE FROM reports WHERE uid LIKE 'smoke-%' OR station_id = 'smoke-1'").run()
  await env.DB.prepare("DELETE FROM users WHERE uid LIKE 'smoke-%'").run()
  await env.DB.prepare("DELETE FROM station_facts WHERE station_id = 'smoke-1'").run()
  const a = { uid: 'smoke-a', name: 'Ngô Phan Quốc Đạt', authTime: 1000, provider: null }
  const b = { uid: 'smoke-b', name: 'Trần Văn Bình', authTime: 1000, provider: null }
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
  const users = ['a', 'b', 'c', 'd', 'e'].map((k) => ({ uid: `smoke-${k}`, name: `Smoke ${k.toUpperCase()}`, authTime: 1000, provider: null }))
  const picks = ['wuling', 'wuling', 'byd-atto3', 'vf8', 'mg']
  for (let i = 0; i < users.length; i++) console.log('vehicle bonus', users[i].uid, await updateProfile(env, users[i], { vehicle: picks[i], vehiclePublic: i === 0 }))
  console.log('vehicle bonus again (expect 0)', await updateProfile(env, users[0], { vehicle: 'byd' }))
  console.log('profile A', publicProfile(await ensureUser(env, users[0])))
  console.log('leaders with vehicle', (await leaderboard(env)).map((l) => [l.nickname, l.points, l.vehicle]))
  console.log('fleet', JSON.stringify(await vehicleStats(env)))

  // Xóa tài khoản: hồ sơ biến mất, báo cáo ở lại dưới mã ẩn danh, số liệu trạm không đổi.
  console.log('delete A', await deleteAccount(env, a.uid))
  console.log('delete A again (expect nothing left)', await deleteAccount(env, a.uid))
  console.log('A user rows (expect 0)', (await env.DB.prepare('SELECT COUNT(*) AS n FROM users WHERE uid = ?').bind(a.uid).first<{ n: number }>())?.n)
  console.log('A reports by uid (expect [])', await recentReports(env, a.uid))
  console.log('reports left on smoke-1', (await env.DB.prepare("SELECT uid, pillars, max_kw, confirmed FROM reports WHERE station_id = 'smoke-1'").all()).results)
  console.log('facts after delete', (await allFacts(env))['smoke-1'])
  console.log('leaders after delete', (await leaderboard(env)).map((l) => [l.nickname, l.points]))
  console.log('A signs in again (fresh profile)', publicProfile(await ensureUser(env, a)).points)
  await env.DB.prepare("DELETE FROM reports WHERE uid LIKE 'smoke-%' OR station_id = 'smoke-1'").run()
  await env.DB.prepare("DELETE FROM users WHERE uid LIKE 'smoke-%'").run()
  await env.DB.prepare("DELETE FROM station_facts WHERE station_id = 'smoke-1'").run()
} finally {
  await dispose()
}

// Chạy luồng Community trên D1 cục bộ (wrangler), không cần đăng nhập Google.
// Usage: node --experimental-strip-types scripts/community-smoke.mts
import { getPlatformProxy } from 'wrangler'
import { allFacts, deleteAccount, ensureUser, leaderboard, publicProfile, recentReports, submitReport, updateProfile, vehicleStats } from '../server/community.ts'
import { approvedStations, mySubmissions, submitStation } from '../server/submissions.ts'
import { reviewSql } from './review-submissions.mjs'
import type { Env } from '../server/lib.ts'

const { env, dispose } = await getPlatformProxy<Env>()
try {
  // D1 cục bộ: bỏ dấu xóa tài khoản của lần chạy trước, không thì phiên cũ bị từ chối (401).
  await env.DB.prepare('DELETE FROM deleted_accounts').run()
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
  console.log('A signs in again (fresh profile)', publicProfile(await ensureUser(env, { ...a, authTime: Math.floor(Date.now() / 1000) + 60 })).points)
  await env.DB.prepare("DELETE FROM reports WHERE uid LIKE 'smoke-%' OR station_id = 'smoke-1'").run()
  await env.DB.prepare("DELETE FROM users WHERE uid LIKE 'smoke-%'").run()
  await env.DB.prepare("DELETE FROM station_facts WHERE station_id = 'smoke-1'").run()

  // Báo trạm mới: gửi → người khác xác nhận → duyệt hai lần (điểm chỉ cộng một lần) → xóa tài khoản.
  await env.DB.prepare("DELETE FROM station_submissions WHERE name = 'Trạm smoke'").run()
  const p = { uid: 'smoke-p', name: 'Smoke P', authTime: 1000, provider: null }
  const q = { uid: 'smoke-q', name: 'Smoke Q', authTime: 1000, provider: null }
  const spot = { name: 'Trạm smoke', brand: 'evia', address: 'Km 1 đường Thử', lat: 13.5, lng: 107.9, pillars: 2, maxKw: 60, current: 'DC' as const, note: 'riêng tư' }
  console.log('P submits (created)', await submitStation(env, p, spot))
  console.log('P repeats (expect 409)', await submitStation(env, p, spot).catch((err) => [err.status, err.message]))
  console.log('Q same place (confirmed)', await submitStation(env, q, { ...spot, lat: 13.5003 }))
  const mine = await mySubmissions(env, p.uid)
  const id = Number((await env.DB.prepare("SELECT id FROM station_submissions WHERE name = 'Trạm smoke'").first<{ id: number }>())?.id)
  console.log('P list', mine, 'public while pending (expect false)', (await approvedStations(env)).some((s) => s.name === 'Trạm smoke'))
  for (let i = 0; i < 2; i++) await env.DB.prepare(reviewSql('approve', id)).run()
  console.log('points after two approvals (expect 20, 5)', (await ensureUser(env, p)).points, (await ensureUser(env, q)).points)
  console.log('public', (await approvedStations(env)).filter((s) => s.name === 'Trạm smoke'))
  await deleteAccount(env, p.uid)
  await deleteAccount(env, q.uid)
  console.log('after deletion (anonymous uid, note null)', await env.DB.prepare('SELECT uid, note, status FROM station_submissions WHERE id = ?').bind(id).first())
  console.log('confirmations left (expect 0)', (await env.DB.prepare('SELECT COUNT(*) AS n FROM station_submission_confirmations WHERE submission_id = ?').bind(id).first<{ n: number }>())?.n)
  await env.DB.prepare('DELETE FROM station_submissions WHERE id = ?').bind(id).run()
} finally {
  await dispose()
}

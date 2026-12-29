import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createTestDb, type TestDb } from './helpers/d1.ts'
import { deleteAccount, ensureUser, submitReport, updateProfile } from '../server/community.ts'
import { listings } from '../server/claims.ts'
import { edgeCached, readJson, type VerifiedUser } from '../server/lib.ts'
import { DAILY_REPORT_LIMIT, POINTS } from '../src/community/rules.ts'
import { pilot } from '../src/community/pilot.ts'

const user = (uid: string): VerifiedUser => ({ uid, name: uid, authTime: Math.floor(Date.now() / 1000), provider: 'google.com' })
const an = user('an')
const binh = user('binh')
const good = { stationId: 'st-1', pillars: 4, maxKw: 120, current: 'DC' as const }
const other = { ...good, pillars: 9 }

let db: TestDb
beforeEach(() => {
  db = createTestDb()
  // D1 chạy mỗi batch trọn vẹn; node:sqlite dùng chung một kết nối nên xếp hàng batch để mô phỏng.
  const d1 = db.env.DB as unknown as { batch: (s: unknown[]) => Promise<unknown> }
  const batch = d1.batch.bind(d1)
  let tail: Promise<unknown> = Promise.resolve()
  d1.batch = (s) => (tail = tail.catch(() => undefined).then(() => batch(s)))
})
afterEach(() => db.close())
const row = (uid: string) => db.rows<{ points: number; confirmed_count: number; report_count: number; first_count: number; day_count: number }>('SELECT * FROM users WHERE uid = ?', uid)[0]

describe('điểm Community không cộng trùng', () => {
  it('gửi song song không vượt hạn mức trong ngày', async () => {
    await ensureUser(db.env, an)
    const sent = await Promise.allSettled(Array.from({ length: 60 }, (_, i) => submitReport(db.env, an, { ...good, stationId: 'st-' + i })))
    assert.equal(sent.filter((r) => r.status === 'fulfilled').length, DAILY_REPORT_LIMIT)
    assert.equal(row('an').points, DAILY_REPORT_LIMIT * POINTS.report)
    assert.equal(row('an').report_count, DAILY_REPORT_LIMIT)
    assert.equal(row('an').day_count, DAILY_REPORT_LIMIT)
  })

  it('gửi song song cùng một trạm chỉ tính một báo cáo', async () => {
    await ensureUser(db.env, an)
    const sent = await Promise.all(Array.from({ length: 5 }, () => submitReport(db.env, an, good)))
    assert.equal(sent.reduce((n, r) => n + r.pointsEarned, 0), POINTS.report)
    assert.deepEqual([row('an').points, row('an').report_count, row('an').first_count], [POINTS.report, 1, 1])
  })

  it('sửa qua sửa lại không nhận thưởng trùng khớp lần hai', async () => {
    await submitReport(db.env, binh, good)
    assert.equal((await submitReport(db.env, an, good)).pointsEarned, POINTS.report + POINTS.confirmed)
    for (let i = 0; i < 5; i++) {
      const wrong = await submitReport(db.env, an, other)
      assert.deepEqual([wrong.pointsEarned, wrong.confirmed], [0, false])
      const back = await submitReport(db.env, an, good)
      assert.deepEqual([back.pointsEarned, back.confirmed], [0, true])
    }
    for (const uid of ['an', 'binh']) {
      assert.deepEqual([row(uid).points, row(uid).confirmed_count], [POINTS.report + POINTS.confirmed, 1])
    }
  })

  it('nhiều lần khớp song song chỉ thưởng mỗi bên một lần', async () => {
    await submitReport(db.env, binh, good)
    await submitReport(db.env, an, other)
    await Promise.all(Array.from({ length: 8 }, () => submitReport(db.env, an, good)))
    for (const uid of ['an', 'binh']) assert.equal(row(uid).points, POINTS.report + POINTS.confirmed)
  })

  it('khai báo xe song song chỉ thưởng một lần', async () => {
    await ensureUser(db.env, an)
    const vehicle = 'vf5'
    const earned = await Promise.all(Array.from({ length: 10 }, () => updateProfile(db.env, an, { vehicle })))
    assert.equal(earned.reduce((a, b) => a + b, 0), POINTS.vehicle)
    assert.equal(row('an').points, POINTS.vehicle)
  })
})

describe('xóa tài khoản và khóa tài khoản', () => {
  it('báo cáo đang gửi dở lúc xóa tài khoản không ghi lại uid', async () => {
    await ensureUser(db.env, an)
    const d1 = db.env.DB as unknown as { batch: (s: unknown[]) => Promise<unknown> }
    const batch = d1.batch
    d1.batch = async (s) => {
      d1.batch = batch
      await deleteAccount(db.env, 'an')
      return batch(s)
    }
    await submitReport(db.env, an, good)
    assert.equal(db.rows("SELECT 1 FROM reports WHERE uid = 'an'").length, 0)
  })

  it('dấu vết tài khoản đã xóa quá 2 ngày được dọn khi người khác hoạt động', async () => {
    await ensureUser(db.env, an)
    await deleteAccount(db.env, 'an')
    await db.env.DB.prepare('UPDATE deleted_accounts SET deleted_at = ?').bind(Date.now() - 3 * 86400000).run()
    await ensureUser(db.env, binh)
    assert.equal(db.rows('SELECT * FROM deleted_accounts').length, 0)
  })

  it('khóa chủ quán thì quán mất dấu xác minh', async () => {
    await ensureUser(db.env, an)
    await db.env.DB.prepare("INSERT INTO place_claims (place,uid,proof,challenge,photo,status,created_at) VALUES (?,'an','','LR-1','x','verified',1)")
      .bind([...pilot.keys()][0]).run()
    assert.equal((await listings(db.env)).length, 1)
    await db.env.DB.prepare("UPDATE users SET blocked = 1 WHERE uid = 'an'").run()
    assert.equal((await listings(db.env)).length, 0)
  })
})

describe('tiện ích máy chủ', () => {
  it('readJson chặn dữ liệu quá lớn dù không có content-length', async () => {
    const body = (n: number) => new Request('https://x.test', {
      method: 'POST', duplex: 'half',
      body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(JSON.stringify({ a: 'ă'.repeat(n) }))); c.close() } })
    } as RequestInit)
    assert.deepEqual(await readJson(body(3), 100, 'to'), { a: 'ăăă' })
    await assert.rejects(readJson(body(300), 100, 'to'), { status: 413 })
  })

  it('edgeCached dùng lại bản lưu và bỏ qua query string', async () => {
    const store = new Map<string, Response>()
    const root = globalThis as unknown as { caches?: unknown }
    const before = root.caches
    root.caches = { default: { match: async (k: Request) => store.get(k.url)?.clone(), put: async (k: Request, r: Response) => void store.set(k.url, r) } }
    try {
      let built = 0
      const ask = (url: string, status = 200) => edgeCached({ request: new Request(url), waitUntil: () => undefined } as never, async () => new Response(String(++built), { status }))
      assert.equal(await (await ask('https://x.test/a')).text(), '1')
      assert.equal(await (await ask('https://x.test/a?b=1')).text(), '1')
      await ask('https://x.test/e', 500)
      assert.equal(await (await ask('https://x.test/e')).text(), '3')
    } finally { root.caches = before }
  })
})

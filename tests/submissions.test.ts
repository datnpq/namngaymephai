import { after, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createTestDb, type TestDb } from './helpers/d1.ts'
import { DELETED_UID_PREFIX, deleteAccount, monthlyHunters, submitReport, vnMonthStart } from '../server/community.ts'
import { approvedStations, mySubmissions, submitStation } from '../server/submissions.ts'
import { onRequestGet as getMine, onRequestOptions, onRequestPost } from '../functions/api/submissions.ts'
import { onRequestGet as getPublic } from '../functions/api/community-stations.ts'
import { POINTS } from '../src/community/rules.ts'
import { cleanText, DAILY_SUBMISSION_LIMIT, SUBMISSION_BRANDS, validateSubmission, type StationSubmission } from '../src/community/submissions.ts'
import { readPublicSubmissions, stationsAround, withCommunityStations } from '../src/data/communityStations.ts'
import { toGeoJSON } from '../src/data/stations.ts'
import { matchesCharge } from '../src/utils/pillars.ts'
import type { Station } from '../src/types.ts'
import { formatSubmission, LIST_SQL, parseArgs, parseId, reviewSql, safeText } from '../scripts/review-submissions.mjs'

const an = { uid: 'uid-an', name: 'Nguyễn Văn An', authTime: 1000, provider: null }
const binh = { uid: 'uid-binh', name: 'Trần Thị Bình', authTime: 1000, provider: null }
const chi = { uid: 'uid-chi', name: 'Lê Chi', authTime: 1000, provider: null }
const place: StationSubmission = {
  name: 'Trạm EVIA Lê Lai', brand: 'evia', address: '12 Lê Lai, Quận 1, TP. Hồ Chí Minh',
  lat: 10.7712, lng: 106.6952, pillars: 3, maxKw: 60, current: 'DC', note: 'gọi An 0900000000'
}
/** Cách `place` n mét về phía bắc. */
const north = (meters: number, patch: Partial<StationSubmission> = {}) => ({ ...place, lat: place.lat + meters / 111195, ...patch })
const status = (code: number) => (err: Error & { status?: number }) => err.status === code

// Chạy đúng câu SQL mà scripts/review-submissions.mjs gửi cho wrangler.
const review = (db: TestDb, action: string, id = 1) => db.rows<{ id: number }>(reviewSql(action, id)).length
const points = (db: TestDb) =>
  Object.fromEntries(db.rows<{ uid: string; points: number }>('SELECT uid, points FROM users').map((r) => [r.uid, r.points]))

describe('validateSubmission', () => {
  it('normalises a full submission and drops unknown fields', () => {
    assert.deepEqual(validateSubmission({ ...place, name: '  Trạm \n EVIA   Lê Lai ', uid: 'x', status: 'approved' }), place)
    const minimal = validateSubmission({ ...place, brand: 'khac', pillars: null, maxKw: undefined, current: '', note: '  ' })
    assert.ok(typeof minimal !== 'string')
    assert.deepEqual([minimal.pillars, minimal.maxKw, minimal.current, minimal.note], [null, null, null, null])
  })

  it('strips control, hidden and direction-changing characters', () => {
    assert.equal(cleanText('Tr\u1ea1m\u001b[31m\u0000 \u202eA\u200b\u2028B\ufeff\ud800'), 'Trạm[31m A B')
    assert.equal(cleanText(42), '')
    assert.match(String(validateSubmission({ ...place, name: '\u200b\u200b\u200b\u200b' })), /Tên trạm/)
  })

  it('rejects anything outside the allowed ranges', () => {
    const bad: Record<string, unknown>[] = [
      { lat: 1.3, lng: 103.8 }, { lat: '10.77' }, { lat: NaN }, { lng: Infinity }, { lat: null },
      { name: 'ab' }, { name: 'x'.repeat(81) }, { address: 'abc' }, { address: 'x'.repeat(161) }, { note: 'x'.repeat(201) },
      { name: 'Trạm <b>' }, { note: 'xem https://spam.example' }, { address: 'www.spam.example Q1' },
      { brand: 'tesla' }, { brand: '__proto__' }, { brand: undefined },
      { pillars: 0 }, { pillars: 51 }, { pillars: 1.5 }, { pillars: '3' }, { pillars: [3] }, { pillars: true },
      { maxKw: 2 }, { maxKw: 401 }, { maxKw: '60' }, { current: 'dc' }, { current: ['DC'] }
    ]
    for (const patch of bad) assert.equal(typeof validateSubmission({ ...place, ...patch }), 'string', JSON.stringify(patch))
    for (const input of [null, undefined, 'x', []]) assert.equal(typeof validateSubmission(input), 'string')
  })

  it('offers every registered network once, with the unknown option last', () => {
    assert.equal(new Set(SUBMISSION_BRANDS.map((b) => b.key)).size, SUBMISSION_BRANDS.length)
    assert.deepEqual(SUBMISSION_BRANDS.at(-1), { key: 'khac', name: 'Khác / không rõ' })
  })
})

describe('submitStation', () => {
  it('stores a pending row, awards nothing and shows it only to the submitter', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    assert.deepEqual(await submitStation(db.env, an, place), { outcome: 'created' })
    assert.deepEqual(points(db), { [an.uid]: 0 })
    assert.deepEqual(await approvedStations(db.env), [])
    const [mine] = await mySubmissions(db.env, an.uid)
    assert.deepEqual([mine.name, mine.status, mine.own, mine.stationId], [place.name, 'pending', true, null])
    assert.deepEqual(await mySubmissions(db.env, binh.uid), [])
  })

  it('rejects the same user reporting the same place, without using up the daily limit', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    await submitStation(db.env, an, place)
    await assert.rejects(submitStation(db.env, an, north(60)), status(409))
    await assert.rejects(submitStation(db.env, an, north(60, { brand: 'khac' })), status(409))
    assert.deepEqual(db.rows('SELECT submit_count FROM users'), [{ submit_count: 1 }])
    // Xa hơn 100 m, hoặc mạng khác ngay bên cạnh, là trạm khác.
    await submitStation(db.env, an, north(130))
    await submitStation(db.env, an, north(5, { brand: 'eboost' }))
    assert.equal(db.rows('SELECT id FROM station_submissions').length, 3)
  })

  it('counts a second user as one confirmation and never leaks the first user’s text', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    await submitStation(db.env, an, place)
    const other = north(40, { brand: 'khac', name: 'Bãi xe Lê Lai' })
    assert.deepEqual(await submitStation(db.env, binh, other), { outcome: 'confirmed' })
    await assert.rejects(submitStation(db.env, binh, other), status(409))
    assert.equal(db.rows('SELECT id FROM station_submissions').length, 1)
    assert.equal(db.rows('SELECT uid FROM station_submission_confirmations').length, 1)
    const [mine] = await mySubmissions(db.env, binh.uid)
    assert.deepEqual([mine.name, mine.own, mine.status], ['Bãi xe Lê Lai', false, 'pending'])
  })

  it('blocks a place that is already approved, but allows it again after a rejection', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    await submitStation(db.env, an, place)
    review(db, 'approve')
    await assert.rejects(submitStation(db.env, binh, place), status(409))
    review(db, 'reject')
    assert.deepEqual(await submitStation(db.env, binh, place), { outcome: 'created' })
  })

  it('enforces the daily limit, also for parallel requests, and resets it the next day', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    const results = await Promise.allSettled(
      Array.from({ length: DAILY_SUBMISSION_LIMIT + 3 }, (_, i) => submitStation(db.env, an, north(i * 500)))
    )
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, DAILY_SUBMISSION_LIMIT)
    await assert.rejects(submitStation(db.env, an, north(-900)), status(429))
    assert.equal(db.rows('SELECT id FROM station_submissions').length, DAILY_SUBMISSION_LIMIT)
    // Xác nhận trạm của người khác cũng tính vào hạn mức.
    await submitStation(db.env, binh, north(-2000))
    await assert.rejects(submitStation(db.env, an, north(-2000)), status(429))
    db.rows("UPDATE users SET submit_day = '2000-01-01'")
    await submitStation(db.env, an, north(-900))
    assert.deepEqual(db.rows('SELECT submit_count FROM users WHERE uid = ?', an.uid), [{ submit_count: 1 }])
  })

  it('does not create two rows when the same place arrives twice at once', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    await Promise.allSettled([submitStation(db.env, an, place), submitStation(db.env, an, place), submitStation(db.env, binh, place)])
    assert.equal(db.rows('SELECT id FROM station_submissions').length, 1)
  })
})

describe('review', () => {
  it('awards submitter and confirmers exactly once, however often it is approved', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    await submitStation(db.env, an, place)
    await submitStation(db.env, binh, place)
    await submitStation(db.env, chi, north(5000))
    const expected = { [an.uid]: POINTS.newStationOther, [binh.uid]: POINTS.newStationConfirm, [chi.uid]: 0 }
    assert.equal(review(db, 'approve'), 1)
    assert.deepEqual(points(db), expected)
    assert.equal(review(db, 'approve'), 0)
    // Gỡ rồi duyệt lại: trạm mất rồi hiện lại, điểm không đổi.
    assert.equal(review(db, 'reject'), 1)
    assert.deepEqual(await approvedStations(db.env), [])
    assert.equal(review(db, 'approve'), 1)
    assert.deepEqual(points(db), expected)
    assert.equal((await mySubmissions(db.env, an.uid))[0].stationId, 'cm-1')
  })

  it('awards nothing on rejection', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    await submitStation(db.env, an, place)
    review(db, 'reject')
    assert.deepEqual(points(db), { [an.uid]: 0 })
    assert.equal((await mySubmissions(db.env, an.uid))[0].status, 'rejected')
  })

  it('changes neither status nor points when awarding fails', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    await submitStation(db.env, an, place)
    db.rows("CREATE TRIGGER broken BEFORE UPDATE OF points ON users BEGIN SELECT RAISE(ABORT, 'boom'); END")
    assert.throws(() => review(db, 'approve'), /boom/)
    assert.deepEqual(db.rows('SELECT status, rewarded FROM station_submissions'), [{ status: 'pending', rewarded: 0 }])
  })

  it('takes only integer ids and needs --remote spelled out', () => {
    for (const id of ['1;DROP TABLE users', '1 OR 1=1', '-1', '0', '1.5', '', undefined, '0x1', '１']) assert.throws(() => parseId(id))
    assert.throws(() => reviewSql("approved' --", 1))
    assert.deepEqual(parseArgs([]), { action: 'list', id: null, remote: false })
    assert.equal(parseArgs(['approve', '12']).remote, false)
    assert.deepEqual(parseArgs(['approve', '12', '--remote']), { action: 'approve', id: 12, remote: true })
    for (const argv of [['--remte'], ['--remote', '--local'], ['approve'], ['approve', '1', '2'], ['drop', '1']]) {
      assert.throws(() => parseArgs(argv))
    }
  })

  it('lists hostile text without letting it control the terminal', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    await submitStation(db.env, an, { ...place, name: "'); DROP TABLE users;--", note: 'a\u001b[2J\u009b31m\r\n#9 giả \u202e' })
    await submitStation(db.env, binh, { ...place, name: 'x\u001b]0;pwn\u0007' })
    const [row] = db.rows(LIST_SQL)
    const text = formatSubmission(row)
    assert.doesNotMatch(text.replaceAll('\n', ''), /\p{C}/u)
    assert.equal(text.split('\n').filter((l) => l.startsWith('#')).length, 1)
    assert.match(text, /DROP TABLE users/)
    assert.equal(safeText(null), '')
  })
})

describe('account deletion', () => {
  it('deletes unpublished suggestions and anonymises the ones others rely on', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    await submitStation(db.env, an, place) // 1: sẽ duyệt
    await submitStation(db.env, an, north(1000)) // 2: chờ, không ai xác nhận
    await submitStation(db.env, an, north(2000)) // 3: chờ, Bình xác nhận
    await submitStation(db.env, an, north(3000)) // 4: bị từ chối
    await submitStation(db.env, binh, north(2000))
    await submitStation(db.env, binh, north(9000)) // 5: của Bình, An xác nhận
    await submitStation(db.env, an, north(9000))
    review(db, 'approve', 1)
    review(db, 'reject', 4)
    const before = await approvedStations(db.env)

    assert.equal((await deleteAccount(db.env, an.uid)).profileDeleted, true)
    const left = db.rows<{ id: number; uid: string; note: string | null }>('SELECT id, uid, note FROM station_submissions ORDER BY id')
    assert.deepEqual(left.map((r) => r.id), [1, 3, 5])
    for (const r of left.slice(0, 2)) {
      assert.match(r.uid, new RegExp(`^${DELETED_UID_PREFIX}[0-9a-f]{32}$`))
      assert.equal(r.note, null)
    }
    assert.notEqual(left[0].uid, left[1].uid)
    assert.equal(left[2].uid, binh.uid)
    assert.deepEqual(db.rows('SELECT submission_id, uid FROM station_submission_confirmations'), [{ submission_id: 3, uid: binh.uid }])
    for (const table of ['station_submissions', 'station_submission_confirmations', 'users', 'deleted_accounts']) {
      assert.equal(JSON.stringify(db.rows(`SELECT * FROM ${table}`)).includes(an.uid), false, table)
    }
    assert.deepEqual(await approvedStations(db.env), before)
    // Duyệt sau khi người báo đã xóa tài khoản: không lỗi, chỉ người xác nhận được điểm.
    review(db, 'approve', 3)
    assert.deepEqual(points(db), { [binh.uid]: POINTS.newStationConfirm })
  })

  it('cannot be used to reset the daily limit, and repeats safely', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    for (let i = 0; i < DAILY_SUBMISSION_LIMIT; i++) await submitStation(db.env, an, north(i * 500))
    await deleteAccount(db.env, an.uid)
    await deleteAccount(db.env, an.uid)
    assert.equal(db.rows('SELECT id FROM station_submissions').length, 0)
    await assert.rejects(submitStation(db.env, an, place), status(401))
    const back = { ...an, authTime: Math.floor(Date.now() / 1000) + 60 }
    await assert.rejects(submitStation(db.env, back, place), status(429))
  })
})

// ---------- Route thật với ID token ký tại chỗ (JWKS giả lập) ----------

const PROJECT = 'test-project'
const keyPair = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']
)
const jwk = { ...(await crypto.subtle.exportKey('jwk', keyPair.publicKey)), kid: 'test-key' }
const realFetch = globalThis.fetch
globalThis.fetch = (async () => new Response(JSON.stringify({ keys: [jwk] }))) as typeof fetch
after(() => {
  globalThis.fetch = realFetch
})
const b64url = (data: string | ArrayBuffer) => Buffer.from(data as string).toString('base64url')
async function bearer(uid: string) {
  const now = Math.floor(Date.now() / 1000)
  const body = [{ alg: 'RS256', kid: 'test-key' }, {
    aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, sub: uid, name: 'Nguyễn Văn An', iat: now - 10, exp: now + 3600, auth_time: now - 10
  }].map((part) => b64url(JSON.stringify(part))).join('.')
  return `Bearer ${body}.${b64url(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keyPair.privateKey, Buffer.from(body)))}`
}
type Handler = typeof onRequestPost
const call = (handler: Handler, db: TestDb, method: string, headers: Record<string, string> = {}, body?: string) =>
  handler({ request: new Request('https://namngaymephai.com/api/x', { method, headers, body }), env: db.env } as unknown as Parameters<Handler>[0]) as Promise<Response>

describe('routes', () => {
  it('requires a valid token to submit or read your own list', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    assert.equal((await call(onRequestPost, db, 'POST', {}, JSON.stringify(place))).status, 401)
    assert.equal((await call(getMine, db, 'GET')).status, 401)
    const forged = (await bearer(an.uid)).slice(0, -6) + 'AAAAAA'
    assert.equal((await call(onRequestPost, db, 'POST', { authorization: forged }, JSON.stringify(place))).status, 401)
    assert.equal(db.rows('SELECT * FROM users').length, 0)
  })

  it('validates on the server and ignores a uid or status sent by the client', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    const authorization = await bearer(an.uid)
    for (const body of ['{', 'null', JSON.stringify({ ...place, lat: 48 })]) {
      assert.equal((await call(onRequestPost, db, 'POST', { authorization }, body)).status, 400)
    }
    const res = await call(onRequestPost, db, 'POST', { authorization, origin: 'capacitor://localhost' },
      JSON.stringify({ ...place, uid: binh.uid, status: 'approved', reward: 9999 }))
    assert.equal(res.status, 201)
    assert.equal(res.headers.get('access-control-allow-origin'), 'capacitor://localhost')
    assert.deepEqual(db.rows('SELECT uid, status, reward FROM station_submissions'), [{ uid: an.uid, status: 'pending', reward: POINTS.newStationOther }])
    const mine = await (await call(getMine, db, 'GET', { authorization })).json() as { submissions: unknown[] }
    assert.equal(mine.submissions.length, 1)
    assert.equal((await call(onRequestOptions as Handler, db, 'OPTIONS', { origin: 'https://localhost' })).status, 204)
  })

  it('serves approved stations publicly, cached, without identity, note or review data', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    await submitStation(db.env, an, place)
    await submitStation(db.env, an, north(1000, { name: 'Trạm chưa duyệt' }))
    await submitStation(db.env, an, north(2000, { name: 'Trạm bị từ chối' }))
    review(db, 'approve', 1)
    review(db, 'reject', 3)
    const res = await call(getPublic, db, 'GET')
    assert.equal(res.headers.get('cache-control'), 'public, max-age=300')
    const text = await res.text()
    for (const secret of [an.uid, 'gọi An', 'chưa duyệt', 'từ chối', 'uid', 'note', 'reward']) assert.equal(text.includes(secret), false, secret)
    const { stations } = JSON.parse(text) as { stations: Record<string, unknown>[] }
    const { approvedAt, ...rest } = stations[0]
    assert.equal(typeof approvedAt, 'number')
    const { note: _note, ...expected } = place
    assert.deepEqual([stations.length, rest], [1, { id: 'cm-1', ...expected }])
  })

  it('accepts pillar reports for a community station', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    await submitReport(db.env, an, { stationId: 'cm-1', pillars: 2, maxKw: 60, current: 'DC' })
    assert.deepEqual(db.rows('SELECT station_id FROM station_facts'), [{ station_id: 'cm-1' }])
  })
})

describe('client merge', () => {
  const official = (patch: Partial<Station>): Station => ({
    id: 'dl-1', country: 'VN', brand: 'VinFast', owner: '', name: 'A', address: '', province: 'TP. Hồ Chí Minh', type: 'Công cộng',
    mapAddress: '', status: 'Đang hoạt động', lat: 10.78, lng: 106.7, chargers: null, pillars: [], ...patch
  })
  const base = [official({}), official({ id: 'dl-2', province: 'Hà Nội', lat: 21, lng: 105.8 })]
  const { note: _note, ...rest } = place
  const approved = { ...rest, id: 'cm-1', approvedAt: 1766500000000 }

  it('keeps the very same array, so the map GeoJSON is reused, when there is nothing to add', () => {
    const merged = withCommunityStations(base, [], {})
    assert.equal(merged, base)
    assert.equal(toGeoJSON(merged), toGeoJSON(base))
  })

  it('adds a labelled station that filters by network, province and power', () => {
    const merged = withCommunityStations(base, [approved], {})
    assert.equal(base.length, 2)
    const s = merged[2]
    assert.deepEqual([s.id, s.brand, s.province, s.contributed, s.maxPowerKw, s.current, s.pillars.length],
      ['cm-1', 'EVIA', 'TP. Hồ Chí Minh', true, 60, 'DC', 0])
    assert.deepEqual([matchesCharge(s, 'dc60'), matchesCharge(s, 'ac')], [true, false])
    assert.equal(toGeoJSON(merged).features[2].properties?.brandKey, 'evia')
  })

  it('lets a pillar report replace the submitted numbers', () => {
    const fact = { pillars: 4, maxKw: 120, current: 'AC+DC' as const, confirmed: true }
    const s = withCommunityStations(base, [approved], { 'cm-1': fact })[2]
    assert.deepEqual([s.maxPowerKw, s.chargers, s.community], [120, 4, fact])
    assert.deepEqual([matchesCharge(s, 'ac'), matchesCharge(s, 'dc120')], [true, true])
  })

  it('drops malformed rows instead of breaking the map', () => {
    assert.deepEqual(readPublicSubmissions(undefined), [])
    assert.deepEqual(readPublicSubmissions([null, {}, { ...approved, lat: '1' }, { ...approved, id: 'dl-1' }, approved]), [approved])
  })

  it('finds existing stations within about 100 m, nearest first', () => {
    const list = [official({ id: 'far', lat: place.lat + 0.0012, lng: place.lng }), official({ id: 'b', lat: place.lat + 0.0008, lng: place.lng }),
      official({ id: 'a', lat: place.lat, lng: place.lng + 0.0003 })]
    assert.deepEqual(stationsAround(place, list).map((s) => s.station.id), ['a', 'b'])
  })
})

describe('monthly hunters', () => {
  it('starts the month at midnight Vietnam time', () => {
    assert.equal(vnMonthStart(Date.parse('2026-12-31T16:59:59Z')), Date.parse('2026-11-30T17:00:00Z'))
    assert.equal(vnMonthStart(Date.parse('2026-12-31T17:00:00Z')), Date.parse('2026-12-31T17:00:00Z'))
  })

  it('ranks approved stations and new reports of this month only, without uid', async (t) => {
    const db = createTestDb()
    t.after(db.close)
    await submitStation(db.env, an, place)
    await submitStation(db.env, binh, place)
    await submitStation(db.env, chi, north(5000, { brand: 'vinfast' }))
    await submitReport(db.env, chi, { stationId: 'dl-1', pillars: 2, maxKw: 60, current: 'DC' })
    assert.deepEqual((await monthlyHunters(db.env)).map((h) => [h.points, h.stations, h.reports]), [[POINTS.report, 0, 1]])
    review(db, 'approve', 1)
    review(db, 'approve', 2)
    const hunters = await monthlyHunters(db.env)
    assert.deepEqual(hunters.map((h) => [h.rank, h.points, h.stations, h.reports]), [
      [1, POINTS.newStationOther, 1, 0],
      [2, POINTS.newStation + POINTS.report, 1, 1],
      [3, POINTS.newStationConfirm, 0, 0]
    ])
    assert.deepEqual(Object.keys(hunters[0]).sort(), ['id', 'nickname', 'points', 'rank', 'reports', 'stations'])
    assert.doesNotMatch(JSON.stringify(hunters), new RegExp([an, binh, chi].map((u) => u.uid).join('|')))
    review(db, 'reject', 1)
    assert.equal((await monthlyHunters(db.env)).length, 1)
    // Sang tháng sau: về 0.
    assert.deepEqual(await monthlyHunters(db.env, vnMonthStart() + 40 * 86400_000), [])
  })
})

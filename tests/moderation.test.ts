import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { isNicknameAllowed } from '../src/community/nickname.ts'
import { cleanNickname, defaultNickname, HIDDEN_NAME } from '../src/community/rules.ts'
import { deleteAccount, ensureUser, leaderboard, monthlyHunters, publicProfile, reportName, submitReport, updateProfile } from '../server/community.ts'
import { saveVisit } from '../server/visits.ts'
import { submitStation } from '../server/submissions.ts'
import { readHiddenNames, writeHiddenName } from '../src/community/hiddenNames.ts'
import { showsAppDirectory } from '../src/utils/chargingApps.ts'
import { revokeRequest } from '../src/native/appleRevoke.ts'
import { changeSql, LIST_SQL } from '../scripts/review-names.mjs'
import { createTestDb } from './helpers/d1.ts'

const person = (uid: string, name = 'Bình') => ({ uid, name, authTime: Math.floor(Date.now() / 1000), provider: 'google.com' })
const status = (code: number) => (err: unknown) => (err as { status?: number }).status === code
const report = (stationId: string) => ({ stationId, pillars: 2, maxKw: 60, current: 'DC' as const })

async function seed() {
  const db = createTestDb()
  const target = person('target', 'Tèo')
  await submitReport(db.env, target, report('a-1'))
  const id = publicProfile(await ensureUser(db.env, target)).publicId as string
  return { db, target, id }
}

describe('nickname filter', () => {
  it('rejects profanity, impersonation, links and phone numbers', () => {
    for (const bad of ['địt mẹ', 'd1t me', 'd.i.t m.e', 'Lồn', 'vcl', 'F.U.C.K', 'fuck you', 'Admin', 'Quản trị viên',
      'Nằm Ngay Mé Phải', 'bán xe.com', 'www.abc', '0912 345 678', 'a\u202Eb', 'v\u200Bcl']) {
      assert.equal(isNicknameAllowed(bad), false, bad)
    }
  })

  it('keeps ordinary Vietnamese names and words that only look alike without accents', () => {
    for (const ok of ['Đạt EV', 'Bưởi', 'Đèo Gió', 'Lon Ton', 'Các Mác', 'Đức', 'Dũng', 'Bộ Tú Mến', 'Edu Media', 'Diễm', 'Thu Hiệp',
      'Đại', 'Dí Dỏm', 'An 2004', 'Wuling Bingo', 'Ốc Chợ', 'Mỹ Đình', 'Hải-Đăng', 'Phượt thủ', HIDDEN_NAME]) {
      assert.equal(isNicknameAllowed(ok), true, ok)
    }
  })

  it('applies to chosen names and to the name taken from Google or Apple', () => {
    assert.equal(cleanNickname('vcl'), null)
    assert.equal(cleanNickname('Đạt EV'), 'Đạt EV')
    assert.equal(defaultNickname('Nguyễn Văn Lồn'), 'Phượt thủ')
  })
})

describe('reporting a name', () => {
  it('gives every profile a public id that is not the uid, on both boards', async () => {
    const { db, id } = await seed()
    assert.match(id, /^[0-9a-f]{16}$/)
    assert.equal((await leaderboard(db.env))[0].id, id)
    assert.equal((await monthlyHunters(db.env))[0].id, id)
    assert.doesNotMatch(JSON.stringify([await leaderboard(db.env), await monthlyHunters(db.env)]), /target|name_state|public_id/)
    db.close()
  })

  it('hides the name after three different members, not after one member three times', async () => {
    const { db, target, id } = await seed()
    for (let i = 0; i < 3; i++) assert.deepEqual(await reportName(db.env, person('r1'), id), { hidden: false })
    assert.deepEqual(await reportName(db.env, person('r2'), id), { hidden: false })
    assert.deepEqual(await reportName(db.env, person('r3'), id), { hidden: true })
    for (const row of [(await leaderboard(db.env))[0], (await monthlyHunters(db.env))[0]]) {
      assert.equal(row.nickname, HIDDEN_NAME)
      assert.equal(row.id, null)
    }
    // Đổi tên không tự hiện lại; chính chủ được báo.
    await updateProfile(db.env, target, { nickname: 'Tên Mới' })
    assert.equal((await leaderboard(db.env))[0].nickname, HIDDEN_NAME)
    assert.equal(publicProfile(await ensureUser(db.env, target)).nameHidden, true)
    db.close()
  })

  it('does not count reports made about a previous name', async () => {
    const { db, target, id } = await seed()
    await reportName(db.env, person('r1'), id)
    await reportName(db.env, person('r2'), id)
    await updateProfile(db.env, target, { nickname: 'Tên Mới' })
    assert.deepEqual(await reportName(db.env, person('r3'), id), { hidden: false })
    db.close()
  })

  it('refuses unknown ids, your own name, and too many reports a day', async () => {
    const { db, target, id } = await seed()
    await assert.rejects(reportName(db.env, person('r1'), "x' OR 1=1"), status(400))
    await assert.rejects(reportName(db.env, person('r1'), 'f'.repeat(16)), status(404))
    await assert.rejects(reportName(db.env, target, id), status(400))
    for (let i = 0; i < 10; i++) {
      const other = publicProfile(await ensureUser(db.env, person(`many${i}`))).publicId
      await reportName(db.env, person('r1'), other)
    }
    await assert.rejects(reportName(db.env, person('r1'), id), status(429))
    db.close()
  })

  it('removes reports by and about an account when it is deleted', async () => {
    const { db, target, id } = await seed()
    await reportName(db.env, person('r1'), id)
    const r1 = publicProfile(await ensureUser(db.env, person('r1'))).publicId
    await reportName(db.env, person('r2'), r1)
    await deleteAccount(db.env, 'r1')
    assert.deepEqual(db.rows('SELECT * FROM name_reports'), [])
    await reportName(db.env, person('r2'), id)
    await deleteAccount(db.env, target.uid)
    assert.deepEqual(db.rows('SELECT * FROM name_reports'), [])
    db.close()
  })
})

describe('moderator actions', () => {
  it('shows an approved name again and stops further automatic hiding until it changes', async () => {
    const { db, target, id } = await seed()
    for (const r of ['r1', 'r2', 'r3']) await reportName(db.env, person(r), id)
    assert.equal(db.rows(LIST_SQL).length, 1)
    db.rows(changeSql('show', id))
    assert.equal((await leaderboard(db.env))[0].nickname, 'Tèo')
    assert.deepEqual(await reportName(db.env, person('r4'), id), { hidden: false })
    assert.equal(db.rows(LIST_SQL).length, 0)
    await updateProfile(db.env, target, { nickname: 'Khác' })
    for (const r of ['r1', 'r2']) await reportName(db.env, person(r), id)
    assert.deepEqual(await reportName(db.env, person('r3'), id), { hidden: true })
    db.close()
  })

  it('blocks a member from the boards and from contributing, but not from deleting the account', async () => {
    const { db, target, id } = await seed()
    db.rows(changeSql('block', id))
    assert.deepEqual(await leaderboard(db.env), [])
    assert.deepEqual(await monthlyHunters(db.env), [])
    await assert.rejects(submitReport(db.env, target, report('a-2')), status(403))
    await assert.rejects(updateProfile(db.env, target, { nickname: 'Khác' }), status(403))
    await assert.rejects(reportName(db.env, target, 'f'.repeat(16)), status(403))
    await assert.rejects(saveVisit(db.env, target, 'a-1', { vehicle: 'x', payment: 'x', access: 'yes' } as never), status(403))
    await assert.rejects(submitStation(db.env, target, {} as never), status(403))
    assert.equal((await deleteAccount(db.env, target.uid)).profileDeleted, true)
    db.close()
  })

  it('never puts anything but a checked id into SQL', () => {
    assert.throws(() => changeSql('hide', "a' OR '1'='1"))
    assert.throws(() => changeSql('constructor', 'f'.repeat(16)))
  })
})

describe('iOS review rules on the client', () => {
  it('hides the list of other apps only in the iOS app', () => {
    assert.equal(showsAppDirectory('ios'), false)
    assert.equal(showsAppDirectory('android'), true)
    assert.equal(showsAppDirectory('web'), true)
  })

  it('remembers reported names on the device and survives a broken store', () => {
    const data = new Map<string, string>()
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: () => {} }
    writeHiddenName('a', store)
    writeHiddenName('b', store)
    assert.deepEqual(writeHiddenName('a', store), ['b', 'a'])
    assert.deepEqual(readHiddenNames({ ...store, getItem: () => '{oops' }), [])
  })

  it('sends Apple revocation as an authorization code, like the Firebase iOS SDK', () => {
    const req = revokeRequest('key', 'id-token', 'code')
    assert.equal(req.url, 'https://identitytoolkit.googleapis.com/v2/accounts:revokeToken?key=key')
    assert.deepEqual(req.data, { providerId: 'apple.com', tokenType: 'CODE', token: 'code', idToken: 'id-token' })
  })
})

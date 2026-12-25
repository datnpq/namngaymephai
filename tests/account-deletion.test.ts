import { after, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createTestDb } from './helpers/d1.ts'
import {
  DELETED_UID_PREFIX,
  deleteAccount,
  ensureUser,
  leaderboard,
  publicProfile,
  recentReports,
  submitReport,
  updateProfile,
  vehicleStats
} from '../server/community.ts'
import { preflight } from '../server/lib.ts'
import { onRequestDelete, onRequestGet } from '../functions/api/me.ts'
import {
  reauthMethod,
  AccountDeletionError,
  deletionDoneMessage,
  deletionErrorMessage,
  removeCloudSaved,
  runAccountDeletion,
  signedInRecently,
  type DeletionSteps
} from '../src/accountDeletion.ts'

const an = { uid: 'uid-an', name: 'Nguyễn Văn An', authTime: 1000, provider: null }
const binh = { uid: 'uid-binh', name: 'Trần Thị Bình', authTime: 1000, provider: null }
const report = { stationId: 'st-1', pillars: 4, maxKw: 120, current: 'DC' as const }

// Hai người báo khớp nhau ở st-1, An còn báo riêng st-2 và khai báo xe công khai.
async function seed() {
  const db = createTestDb()
  await submitReport(db.env, an, report)
  await submitReport(db.env, binh, report)
  await submitReport(db.env, an, { stationId: 'st-2', pillars: 2, maxKw: 60, current: 'DC' })
  await updateProfile(db.env, an, { vehicle: 'vf8', vehiclePublic: true })
  await updateProfile(db.env, binh, { vehicle: 'vf8' })
  return db
}

describe('deleteAccount (D1)', () => {
  it('removes the profile, points and vehicle of the deleted user only', async () => {
    const db = await seed()
    const binhBefore = publicProfile(await ensureUser(db.env, binh))
    const outcome = await deleteAccount(db.env, an.uid)
    assert.deepEqual(outcome, { profileDeleted: true, reportsKept: 2 })

    assert.deepEqual(db.rows('SELECT uid FROM users'), [{ uid: binh.uid }])
    assert.deepEqual(await recentReports(db.env, an.uid), [])
    const leaders = await leaderboard(db.env)
    assert.equal(leaders.length, 1)
    assert.equal(leaders[0].nickname, binhBefore.nickname)
    assert.deepEqual(publicProfile(await ensureUser(db.env, binh)), binhBefore)
    assert.equal((await recentReports(db.env, binh.uid)).length, 1)
    db.close()
  })

  it('keeps contributed station data but detaches it from the uid', async () => {
    const db = await seed()
    const factsBefore = db.rows('SELECT * FROM station_facts ORDER BY station_id')
    await deleteAccount(db.env, an.uid)

    assert.deepEqual(db.rows('SELECT * FROM station_facts ORDER BY station_id'), factsBefore)
    const kept = db.rows<{ uid: string; station_id: string; pillars: number; confirmed: number }>(
      'SELECT uid, station_id, pillars, confirmed FROM reports WHERE uid != ? ORDER BY station_id', binh.uid
    )
    assert.deepEqual(kept.map((r) => [r.station_id, r.pillars, r.confirmed]), [['st-1', 4, 1], ['st-2', 2, 0]])
    // Mỗi báo cáo một mã ẩn danh riêng, không chứa và không suy ra được từ uid cũ.
    assert.equal(new Set(kept.map((r) => r.uid)).size, kept.length)
    for (const r of kept) assert.match(r.uid, new RegExp(`^${DELETED_UID_PREFIX}[0-9a-f]{32}$`))
    assert.equal(JSON.stringify(db.rows('SELECT * FROM reports')).includes(an.uid), false)
    assert.equal(JSON.stringify(db.rows('SELECT * FROM users')).includes(an.uid), false)
    db.close()
  })

  it('uses a different anonymous id for every deleted account', async () => {
    const db = await seed()
    await deleteAccount(db.env, an.uid)
    await deleteAccount(db.env, binh.uid)
    const uids = db.rows<{ uid: string }>("SELECT DISTINCT uid FROM reports WHERE station_id = 'st-1'")
    assert.equal(uids.length, 2)
    assert.equal(db.rows('SELECT * FROM users').length, 0)
    assert.equal(await vehicleStats(db.env), null)
    db.close()
  })

  it('is idempotent and never re-creates the profile', async () => {
    const db = await seed()
    await deleteAccount(db.env, an.uid)
    assert.deepEqual(await deleteAccount(db.env, an.uid), { profileDeleted: false, reportsKept: 0 })
    assert.deepEqual(await deleteAccount(db.env, 'uid-never-seen'), { profileDeleted: false, reportsKept: 0 })
    assert.deepEqual(db.rows('SELECT uid FROM users'), [{ uid: binh.uid }])
    assert.equal(db.rows('SELECT * FROM reports').length, 3)
    db.close()
  })

  it('never lets an anonymised report confirm a new one', async () => {
    const db = createTestDb()
    await submitReport(db.env, an, report)
    await deleteAccount(db.env, an.uid)
    const outcome = await submitReport(db.env, binh, report)
    assert.equal(outcome.confirmed, false)
    assert.deepEqual(db.rows('SELECT uid FROM users'), [{ uid: binh.uid }])
    assert.deepEqual(db.rows('SELECT confirmed FROM station_facts'), [{ confirmed: 0 }])
    db.close()
  })

  it('cannot be used to confirm your own data or reset the daily limit', async () => {
    const db = createTestDb()
    await submitReport(db.env, an, report)
    await deleteAccount(db.env, an.uid)
    const back = { ...an, authTime: Math.floor(Date.now() / 1000) + 60 }
    const outcome = await submitReport(db.env, back, report)
    assert.equal(outcome.confirmed, false)
    assert.deepEqual(db.rows('SELECT day_count FROM users'), [{ day_count: 2 }])
    db.close()
  })

  it('rejects a session that predates the deletion instead of re-creating the profile', async () => {
    const db = await seed()
    await deleteAccount(db.env, an.uid)
    await assert.rejects(ensureUser(db.env, an), (err: Error & { status?: number }) => err.status === 401)
    assert.deepEqual(db.rows('SELECT uid FROM users'), [{ uid: binh.uid }])
    db.close()
  })

  it('gives a returning user a fresh profile and lets them report the same station again', async () => {
    const db = await seed()
    await deleteAccount(db.env, an.uid)
    const back = { ...an, authTime: Math.floor(Date.now() / 1000) + 60 }
    const fresh = publicProfile(await ensureUser(db.env, back))
    assert.equal(fresh.points, 0)
    assert.equal(fresh.reportCount, 0)
    assert.equal(fresh.vehicle, null)
    // UNIQUE (uid, station_id) không vướng báo cáo cũ đã ẩn danh.
    await submitReport(db.env, back, report)
    assert.equal(db.rows("SELECT * FROM reports WHERE station_id = 'st-1'").length, 3)
    db.close()
  })
})

// ---------- DELETE /api/me với ID token thật (ký bằng khóa tạo tại chỗ, JWKS được giả lập) ----------

const PROJECT = 'test-project'
const keyPair = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true,
  ['sign', 'verify']
)
const jwk = { ...(await crypto.subtle.exportKey('jwk', keyPair.publicKey)), kid: 'test-key' }
const realFetch = globalThis.fetch
globalThis.fetch = (async (input: Parameters<typeof fetch>[0]) => {
  if (String(input).includes('securetoken@system.gserviceaccount.com')) {
    return new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'cache-control': 'max-age=3600' } })
  }
  throw new Error(`unexpected fetch in test: ${String(input)}`)
}) as typeof fetch
after(() => {
  globalThis.fetch = realFetch
})

const b64url = (data: string | ArrayBuffer) =>
  Buffer.from(typeof data === 'string' ? Buffer.from(data) : new Uint8Array(data)).toString('base64url')

async function idToken(uid: string, overrides: Record<string, unknown> = {}): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  const header = b64url(JSON.stringify({ alg: 'RS256', kid: 'test-key', typ: 'JWT' }))
  const payload = b64url(JSON.stringify({
    aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, sub: uid, name: 'Nguyễn Văn An',
    iat: now - 10, exp: now + 3600, auth_time: now - 10, ...overrides
  }))
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keyPair.privateKey, Buffer.from(`${header}.${payload}`))
  return `${header}.${payload}.${b64url(signature)}`
}

type Handler = typeof onRequestDelete
function call(handler: Handler, env: unknown, method: string, headers: Record<string, string> = {}) {
  const request = new Request('https://namngaymephai.com/api/me', { method, headers })
  return handler({ request, env } as unknown as Parameters<Handler>[0]) as Promise<Response>
}

describe('DELETE /api/me', () => {
  it('rejects requests without a valid Firebase ID token and deletes nothing', async () => {
    const db = await seed()
    assert.equal((await call(onRequestDelete, db.env, 'DELETE')).status, 401)
    const forged = (await idToken(an.uid)).slice(0, -6) + 'AAAAAA'
    assert.equal((await call(onRequestDelete, db.env, 'DELETE', { authorization: `Bearer ${forged}` })).status, 401)
    const otherProject = await idToken(an.uid, { aud: 'someone-else' })
    assert.equal((await call(onRequestDelete, db.env, 'DELETE', { authorization: `Bearer ${otherProject}` })).status, 401)
    const expired = await idToken(an.uid, { exp: Math.floor(Date.now() / 1000) - 3600 })
    assert.equal((await call(onRequestDelete, db.env, 'DELETE', { authorization: `Bearer ${expired}` })).status, 401)
    assert.equal(db.rows('SELECT * FROM users').length, 2)
    db.close()
  })

  it('deletes only the account the token belongs to, and can be repeated', async () => {
    const db = await seed()
    const authorization = `Bearer ${await idToken(an.uid)}`
    const first = await call(onRequestDelete, db.env, 'DELETE', { authorization })
    assert.equal(first.status, 200)
    assert.deepEqual(await first.json(), { deleted: true, profileDeleted: true, reportsKept: 2 })
    assert.deepEqual(db.rows('SELECT uid FROM users'), [{ uid: binh.uid }])

    const again = await call(onRequestDelete, db.env, 'DELETE', { authorization })
    assert.equal(again.status, 200)
    assert.deepEqual(await again.json(), { deleted: true, profileDeleted: false, reportsKept: 0 })
    assert.deepEqual(db.rows('SELECT uid FROM users'), [{ uid: binh.uid }])
    db.close()
  })

  it('answers the native app with CORS, and preflight allows DELETE', async () => {
    const db = await seed()
    const authorization = `Bearer ${await idToken(an.uid)}`
    const res = await call(onRequestDelete, db.env, 'DELETE', { authorization, origin: 'capacitor://localhost' })
    assert.equal(res.headers.get('access-control-allow-origin'), 'capacitor://localhost')

    for (const origin of ['https://localhost', 'capacitor://localhost']) {
      const pre = await call(preflight as Handler, db.env, 'OPTIONS', { origin })
      assert.equal(pre.status, 204)
      assert.match(pre.headers.get('access-control-allow-methods') ?? '', /\bDELETE\b/)
    }
    assert.equal((await call(preflight as Handler, db.env, 'OPTIONS', { origin: 'https://evil.example' })).status, 403)
    db.close()
  })

  it('GET /api/me with the pre-deletion token is refused and re-creates nothing', async () => {
    const db = await seed()
    const authorization = `Bearer ${await idToken(an.uid)}`
    await call(onRequestDelete, db.env, 'DELETE', { authorization })
    const res = await call(onRequestGet as Handler, db.env, 'GET', { authorization })
    assert.equal(res.status, 401)
    assert.deepEqual(db.rows('SELECT uid FROM users'), [{ uid: binh.uid }])
    db.close()
  })
})

// ---------- Thứ tự các bước phía app ----------

function fakeSteps(overrides: Partial<DeletionSteps> = {}, needsReauth = true) {
  const calls: string[] = []
  const log = (name: string) => async () => {
    calls.push(name)
  }
  const steps: DeletionSteps = {
    needsReauth: () => needsReauth,
    reauthenticate: log('reauth'),
    deleteCommunity: log('community'),
    deleteCloudSaved: async () => {
      calls.push('saved')
      return 'deleted' as const
    },
    revokeProvider: async () => true,
    deleteAuthUser: log('auth'),
    cleanup: log('cleanup'),
    ...overrides
  }
  return { calls, steps, log }
}

const fails = (code: string, message = code) => async () => {
  throw Object.assign(new Error(message), { code })
}

describe('runAccountDeletion (client flow)', () => {
  it('re-authenticates first, deletes data, then the auth user last', async () => {
    const { calls, steps } = fakeSteps()
    const stages: string[] = []
    assert.equal(await runAccountDeletion(steps, (s) => stages.push(s)), 'complete')
    assert.deepEqual(calls, ['reauth', 'community', 'saved', 'auth', 'cleanup'])
    assert.deepEqual(stages, ['reauth', 'community', 'saved', 'auth'])
  })

  it('skips re-authentication right after a sign-in', async () => {
    const { calls, steps } = fakeSteps({}, false)
    await runAccountDeletion(steps)
    assert.deepEqual(calls, ['community', 'saved', 'auth', 'cleanup'])
  })

  it('deletes nothing when the user cancels re-authentication', async () => {
    const { calls, steps } = fakeSteps({ reauthenticate: fails('auth/popup-closed-by-user') })
    await assert.rejects(runAccountDeletion(steps), (err: unknown) => {
      assert.ok(err instanceof AccountDeletionError)
      assert.equal(err.stage, 'reauth')
      assert.match(deletionErrorMessage(err), /chưa có gì bị xóa/)
      return true
    })
    assert.deepEqual(calls, [])
  })

  it('refuses a different Google account before deleting anything', async () => {
    const { calls, steps } = fakeSteps({ reauthenticate: fails('auth/user-mismatch') })
    await assert.rejects(runAccountDeletion(steps), (err: unknown) => {
      assert.match(deletionErrorMessage(err), /tài khoản Google khác/)
      return true
    })
    assert.deepEqual(calls, [])
  })

  it('keeps the sign-in when the server delete fails, and passes on the server message', async () => {
    const { calls, steps } = fakeSteps({ deleteCommunity: fails('', 'Cộng đồng đang quá tải hôm nay, quay lại sau 7 giờ sáng nhé.') })
    await assert.rejects(runAccountDeletion(steps), (err: unknown) => {
      assert.ok(err instanceof AccountDeletionError)
      assert.equal(err.stage, 'community')
      assert.match(deletionErrorMessage(err), /quá tải/)
      return true
    })
    assert.deepEqual(calls, ['reauth'])
  })

  it('never deletes the auth user while cloud data is still there', async () => {
    const { calls, steps } = fakeSteps({ deleteCloudSaved: fails('permission-denied') })
    await assert.rejects(runAccountDeletion(steps), (err: unknown) => {
      assert.ok(err instanceof AccountDeletionError)
      assert.equal(err.stage, 'saved')
      assert.match(deletionErrorMessage(err), /Bấm xóa lần nữa/)
      return true
    })
    assert.deepEqual(calls, ['reauth', 'community'])
  })

  it('re-authenticates once and retries when Firebase still wants a recent login', async () => {
    let attempts = 0
    const { calls, steps, log } = fakeSteps({}, false)
    steps.deleteAuthUser = async () => {
      attempts++
      if (attempts === 1) await fails('auth/requires-recent-login')()
      await log('auth')()
    }
    await runAccountDeletion(steps)
    assert.deepEqual(calls, ['community', 'saved', 'reauth', 'auth', 'cleanup'])
    assert.equal(attempts, 2)
  })

  it('reports a late re-authentication failure as an unfinished last step, not as "nothing deleted"', async () => {
    const { steps } = fakeSteps({
      deleteAuthUser: fails('auth/requires-recent-login'),
      reauthenticate: fails('auth/popup-blocked')
    }, false)
    await assert.rejects(runAccountDeletion(steps), (err: unknown) => {
      assert.ok(err instanceof AccountDeletionError)
      assert.equal(err.stage, 'auth')
      assert.doesNotMatch(deletionErrorMessage(err), /chưa có gì bị xóa/i)
      return true
    })
  })

  it('revokes the provider after the data is gone and before the sign-in is removed', async () => {
    const { calls, steps } = fakeSteps()
    steps.revokeProvider = async () => {
      calls.push('revoke')
      return true
    }
    assert.equal(await runAccountDeletion(steps), 'complete')
    assert.deepEqual(calls, ['reauth', 'community', 'saved', 'revoke', 'auth', 'cleanup'])
  })

  it('still deletes the account when Apple cannot be revoked, and says so', async () => {
    for (const revokeProvider of [async () => false, fails('network')]) {
      const { calls, steps } = fakeSteps({ revokeProvider: revokeProvider as DeletionSteps['revokeProvider'] })
      const outcome = await runAccountDeletion(steps)
      assert.equal(outcome, 'apple-linked')
      assert.deepEqual(calls, ['reauth', 'community', 'saved', 'auth', 'cleanup'])
      assert.match(deletionDoneMessage(outcome), /Đăng nhập bằng Apple/)
    }
  })

  it('confirms Apple accounts with Apple on iOS and Google accounts with Google', () => {
    assert.equal(reauthMethod(['apple.com'], true), 'apple')
    assert.equal(reauthMethod(['google.com', 'apple.com'], true), 'apple')
    assert.equal(reauthMethod(['google.com', 'apple.com'], false), 'google')
    assert.equal(reauthMethod(['google.com'], true), 'google')
    assert.equal(reauthMethod(['apple.com'], false), null)
    assert.match(deletionErrorMessage(new AccountDeletionError('reauth', { code: 'auth/user-mismatch' }), 'apple'), /tài khoản Apple khác/)
  })

  it('still succeeds when the final sign-out cleanup fails', async () => {
    const { steps } = fakeSteps({ cleanup: fails('whatever') })
    assert.equal(await runAccountDeletion(steps), 'complete')
  })
})

// ---------- Firestore users/{uid}: xóa hẳn, hay chỉ ghi rỗng được ----------

function cloudSaved(remove: Array<'ok' | string>, empty: 'ok' | string) {
  const calls: string[] = []
  const outcome = (name: string, result: 'ok' | string) => async () => {
    calls.push(name)
    if (result !== 'ok') await fails(result)()
  }
  let attempt = 0
  const ops = {
    remove: () => outcome('remove', remove[attempt++] ?? 'ok')(),
    empty: outcome('empty', empty)
  }
  return { calls, ops }
}

describe('cloud saved stations during deletion', () => {
  it('delete OK: nothing is emptied and the flow reports a complete deletion', async () => {
    const cloud = cloudSaved(['ok'], 'ok')
    const { calls, steps } = fakeSteps({ deleteCloudSaved: () => removeCloudSaved(cloud.ops) }, false)
    assert.equal(await runAccountDeletion(steps), 'complete')
    assert.deepEqual(cloud.calls, ['remove'])
    assert.deepEqual(calls, ['community', 'auth', 'cleanup'])
    assert.equal(deletionDoneMessage('complete'), 'Đã xóa tài khoản của bạn')
  })

  it('delete rejected by rules but emptying OK: finishes, yet says a leftover record remains', async () => {
    const cloud = cloudSaved(['permission-denied'], 'ok')
    const { calls, steps } = fakeSteps({ deleteCloudSaved: () => removeCloudSaved(cloud.ops) }, false)
    assert.equal(await runAccountDeletion(steps), 'leftover')
    // Rules từ chối thì không thử xóa lại vô ích.
    assert.deepEqual(cloud.calls, ['remove', 'empty'])
    assert.deepEqual(calls, ['community', 'auth', 'cleanup'])
    const message = deletionDoneMessage('leftover')
    assert.notEqual(message, deletionDoneMessage('complete'))
    assert.match(message, /bản ghi rỗng/)
    // Tài khoản đã gỡ nên không thể mời người dùng bấm lại.
    assert.doesNotMatch(message, /Bấm xóa lần nữa/i)
  })

  it('delete and emptying both rejected: stops before removing the sign-in so the user can retry', async () => {
    const cloud = cloudSaved(['permission-denied'], 'unavailable')
    const { calls, steps } = fakeSteps({ deleteCloudSaved: () => removeCloudSaved(cloud.ops) }, false)
    await assert.rejects(runAccountDeletion(steps), (err: unknown) => {
      assert.ok(err instanceof AccountDeletionError)
      assert.equal(err.stage, 'saved')
      assert.equal(err.code, 'permission-denied')
      assert.match(deletionErrorMessage(err), /Bấm xóa lần nữa/)
      return true
    })
    assert.deepEqual(cloud.calls, ['remove', 'empty'])
    assert.deepEqual(calls, ['community'])
  })

  it('retries the delete once after a transient failure, once the data is emptied', async () => {
    const recovered = cloudSaved(['unavailable', 'ok'], 'ok')
    assert.equal(await removeCloudSaved(recovered.ops), 'deleted')
    assert.deepEqual(recovered.calls, ['remove', 'empty', 'remove'])

    const stillFailing = cloudSaved(['unavailable', 'unavailable'], 'ok')
    assert.equal(await removeCloudSaved(stillFailing.ops), 'emptied')
    assert.deepEqual(stillFailing.calls, ['remove', 'empty', 'remove'])
  })
})

describe('signedInRecently', () => {
  const now = Date.parse('2026-12-16T10:00:00Z')
  it('is true only within a few minutes of the last sign-in', () => {
    assert.equal(signedInRecently('Wed, 16 Dec 2026 09:58:00 GMT', now), true)
    assert.equal(signedInRecently('Wed, 16 Dec 2026 09:55:00 GMT', now), false)
    assert.equal(signedInRecently('Tue, 15 Dec 2026 10:00:00 GMT', now), false)
  })
  it('is false for missing, invalid or future timestamps', () => {
    assert.equal(signedInRecently(undefined, now), false)
    assert.equal(signedInRecently('not a date', now), false)
    assert.equal(signedInRecently('Wed, 16 Dec 2026 11:00:00 GMT', now), false)
  })
})

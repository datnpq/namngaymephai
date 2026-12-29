import { HttpError, type Env, type VerifiedUser } from './lib.ts'
import { requireActiveUser } from './community.ts'
import { pilot } from '../src/community/pilot.ts'
import { proofPage, validHours, validPhoto, type Claim, type Listing } from '../src/community/business.ts'

export async function listings(env: Env) {
  const { results } = await env.DB.prepare(`SELECT id,place,hours FROM place_claims
    WHERE status='verified' AND uid IN (SELECT uid FROM users WHERE blocked=0)`).all<Listing>()
  return results.filter(r => pilot.has(r.place))
}

export async function myClaims(env: Env, uid: string) {
  const { results } = await env.DB.prepare(`SELECT id,place,hours,status,
    CASE WHEN status='pending' THEN challenge END AS challenge
    FROM place_claims WHERE uid=? ORDER BY id DESC`).bind(uid).all<Claim>()
  return results.filter((r,i) => pilot.has(r.place) && results.findIndex(x => x.place === r.place) === i)
}

export async function changeClaim(env: Env, user: VerifiedUser, data: Record<string, unknown>) {
  const { place, action, photo, hours, id } = data
  if (typeof place !== 'string' || !pilot.has(place)) throw new HttpError(400,'Ngoài phạm vi thí điểm')
  await requireActiveUser(env,user)
  const uid = user.uid
  const now = Date.now()
  if (action === 'claim') {
    const proof = proofPage(data.proof)
    if (!proof || !validPhoto(photo) || data.consent !== true) throw new HttpError(400,'Kiểm tra trang chính thức và ảnh quán')
    const code = 'LR-' + crypto.randomUUID().slice(0, 13).toUpperCase()
    const result = await env.DB.prepare(`INSERT OR IGNORE INTO place_claims
      (uid,place,proof,challenge,photo,created_at)
      SELECT ?,?,?,?,?,? WHERE NOT EXISTS
        (SELECT 1 FROM place_claims WHERE place=? AND status='verified')
        AND (SELECT count(*) FROM place_claims WHERE uid=? AND created_at>?) < 3`)
      .bind(uid,place,proof,code,photo,now,place,uid,now-86400000).run()
    if (!result.meta.changes) throw new HttpError(409,'Đã có yêu cầu hoặc đã đạt giới hạn 3 lần trong 24 giờ')
  } else {
    if (!Number.isSafeInteger(id)) throw new HttpError(400,'Yêu cầu không hợp lệ')
    let stmt
    if (action === 'hours' && validHours(hours)) {
      stmt = env.DB.prepare("UPDATE place_claims SET hours=? WHERE id=? AND place=? AND uid=? AND status='verified'").bind(hours,id,place,uid)
    } else if (action === 'cancel') {
      stmt = env.DB.prepare("UPDATE place_claims SET status='rejected',reviewed_at=? WHERE id=? AND place=? AND uid=? AND status='pending'").bind(now,id,place,uid)
    } else throw new HttpError(400,'Yêu cầu không hợp lệ')
    if (!(await stmt.run()).meta.changes) throw new HttpError(403,'Bạn không quản lý địa điểm này')
  }
  return myClaims(env,uid)
}

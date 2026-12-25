import { HttpError, type Env, type VerifiedUser } from './lib.ts'
import { requireActiveUser } from './community.ts'
import type { Visit, VisitSummary } from '../src/community/visits.ts'

export async function readVisits({ DB }: Env, id: string, uid?: string): Promise<VisitSummary> {
  const recent = await DB.prepare(
    `SELECT vehicle, payment, access, date(updated_at/1000, 'unixepoch', '+7 hours') AS day
     FROM charge_visits WHERE station_id = ? ORDER BY updated_at DESC LIMIT 30`
  ).bind(id).all<VisitSummary['recent'][number]>()
  const mine = uid ? await DB.prepare(
    'SELECT vehicle, payment, access FROM charge_visits WHERE station_id = ? AND uid = ?'
  ).bind(id, uid).first<Visit>() : null
  return { recent: recent.results, mine }
}

export async function saveVisit(env: Env, user: VerifiedUser, id: string, visit: Visit) {
  await requireActiveUser(env, user)
  const now = Date.now()
  const result = await env.DB.prepare(
    `INSERT INTO charge_visits(uid, station_id, vehicle, payment, access, updated_at)
     SELECT ?, ?, ?, ?, ?, ? WHERE
       (SELECT COUNT(*) FROM charge_visits WHERE uid = ? AND updated_at >= ?) < 20
       OR EXISTS (SELECT 1 FROM charge_visits WHERE uid = ? AND station_id = ? AND updated_at >= ?)
     ON CONFLICT(uid, station_id) DO UPDATE SET vehicle = excluded.vehicle,
       payment = excluded.payment, access = excluded.access, updated_at = excluded.updated_at`
  ).bind(user.uid, id, visit.vehicle, visit.payment, visit.access, now,
    user.uid, now - 86400000, user.uid, id, now - 86400000).run()
  if (!result.meta.changes) throw new HttpError(429, 'Bạn đã xác nhận 20 trạm trong 24 giờ. Thử lại sau nhé.')
}

export async function removeVisit({ DB }: Env, uid: string, id: string) {
  await DB.prepare('DELETE FROM charge_visits WHERE uid = ? AND station_id = ?').bind(uid, id).run()
}

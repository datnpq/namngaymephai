// Truy vấn D1 cho "Báo trạm mới". Điểm do trigger trong migrations/0005 cộng khi duyệt.
import { HttpError, type Env, type VerifiedUser } from './lib.ts'
import { requireActiveUser, vnDayKey } from './community.ts'
import { newStationReward, POINTS, type Current } from '../src/community/rules.ts'
import {
  COMMUNITY_ID_PREFIX,
  DAILY_SUBMISSION_LIMIT,
  SAME_PLACE_METERS,
  type MySubmission,
  type PublicSubmission,
  type StationSubmission,
  type SubmissionResult,
  type SubmissionStatus
} from '../src/community/submissions.ts'

// Cùng một chỗ: trong bán kính SAME_PLACE_METERS và mạng sạc không mâu thuẫn
// (hai mạng khác nhau đặt cạnh nhau là hai trạm). Khoảng cách tính trên mặt phẳng, đủ đúng ở cỡ trăm mét.
const SAME_PLACE = `s.status IN ('pending', 'approved') AND s.lat BETWEEN ? AND ?
  AND ((s.lat - ?) * 111195) * ((s.lat - ?) * 111195) + ((s.lng - ?) * ?) * ((s.lng - ?) * ?) <= ?
  AND (s.brand = ? OR s.brand = 'khac' OR ? = 'khac')`

function samePlaceParams({ lat, lng, brand }: StationSubmission) {
  const pad = SAME_PLACE_METERS / 111195
  const lngMeters = 111195 * Math.cos((lat * Math.PI) / 180)
  return [lat - pad, lat + pad, lat, lat, lng, lngMeters, lng, lngMeters, SAME_PLACE_METERS ** 2, brand, brand]
}

export async function submitStation(env: Env, user: VerifiedUser, input: StationSubmission): Promise<SubmissionResult> {
  await requireActiveUser(env, user)
  const near = samePlaceParams(input)
  let claimed = false
  // Vòng thứ hai chỉ chạy khi có người chen vào giữa lúc tìm và lúc ghi.
  for (let attempt = 0; attempt < 2; attempt++) {
    const existing = await env.DB.prepare(
      `SELECT s.id, s.uid, s.status, EXISTS (
         SELECT 1 FROM station_submission_confirmations c WHERE c.submission_id = s.id AND c.uid = ?) AS joined
       FROM station_submissions s WHERE ${SAME_PLACE}
       ORDER BY s.status = 'approved' DESC, s.uid = ? DESC, joined DESC, s.id LIMIT 1`
    ).bind(user.uid, ...near, user.uid).first<{ id: number; uid: string; status: SubmissionStatus; joined: number }>()
    if (existing?.status === 'approved') throw new HttpError(409, 'Trạm này đã được cộng đồng góp và có trên bản đồ rồi.')
    if (existing && (existing.uid === user.uid || existing.joined)) {
      throw new HttpError(409, 'Bạn đã báo trạm này rồi, đang chờ duyệt.')
    }

    if (!claimed) {
      await claimDailySlot(env, user.uid)
      claimed = true
    }
    const now = Date.now()
    if (existing) {
      const joined = await env.DB.prepare(
        `INSERT OR IGNORE INTO station_submission_confirmations (submission_id, uid, name, brand, created_at)
         SELECT s.id, u.uid, ?, ?, ? FROM station_submissions s, users u
         WHERE s.id = ? AND s.status = 'pending' AND u.uid = ?`
      ).bind(input.name, input.brand, now, existing.id, user.uid).run()
      if (joined.meta.changes) return { outcome: 'confirmed' }
      continue
    }
    const created = await env.DB.prepare(
      `INSERT INTO station_submissions
         (uid, name, brand, address, lat, lng, pillars, max_kw, current, note, reward, confirm_reward, created_at)
       SELECT u.uid, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? FROM users u
       WHERE u.uid = ? AND NOT EXISTS (SELECT 1 FROM station_submissions s WHERE ${SAME_PLACE})`
    ).bind(input.name, input.brand, input.address, input.lat, input.lng, input.pillars, input.maxKw, input.current,
      input.note, newStationReward(input.brand), POINTS.newStationConfirm, now, user.uid, ...near).run()
    if (created.meta.changes) return { outcome: 'created' }
  }
  throw new HttpError(409, 'Vừa có người báo cùng chỗ này, bạn thử gửi lại nhé.')
}

// Kiểm tra và trừ lượt trong cùng một câu lệnh để gửi song song không vượt được hạn mức.
async function claimDailySlot(env: Env, uid: string) {
  const today = vnDayKey()
  const claim = await env.DB.prepare(
    `UPDATE users SET submit_count = CASE WHEN submit_day = ? THEN submit_count + 1 ELSE 1 END, submit_day = ?
     WHERE uid = ? AND (submit_day <> ? OR submit_count < ?)`
  ).bind(today, today, uid, today, DAILY_SUBMISSION_LIMIT).run()
  if (!claim.meta.changes) {
    throw new HttpError(429, `Hôm nay bạn đã báo ${DAILY_SUBMISSION_LIMIT} trạm rồi, mai báo tiếp nhé!`)
  }
}

/** Đề xuất và xác nhận của chính người đang đăng nhập (chỉ trả chữ do chính họ gõ). */
export async function mySubmissions(env: Env, uid: string): Promise<MySubmission[]> {
  const { results } = await env.DB.prepare(
    `SELECT id, name, brand, status, created_at, 1 AS own FROM station_submissions WHERE uid = ?
     UNION ALL
     SELECT s.id, c.name, c.brand, s.status, c.created_at, 0 AS own
       FROM station_submission_confirmations c JOIN station_submissions s ON s.id = c.submission_id WHERE c.uid = ?
     ORDER BY created_at DESC LIMIT 30`
  ).bind(uid, uid).all<{ id: number; name: string; brand: string; status: SubmissionStatus; created_at: number; own: number }>()
  return results.map((r) => ({
    key: `${r.own ? 'own' : 'join'}-${r.id}`,
    name: r.name,
    brand: r.brand,
    status: r.status,
    own: Boolean(r.own),
    stationId: r.status === 'approved' ? COMMUNITY_ID_PREFIX + r.id : null,
    createdAt: r.created_at
  }))
}

/** Trạm đã duyệt cho mọi người. Không có uid, ghi chú hay số người xác nhận. */
export async function approvedStations(env: Env): Promise<PublicSubmission[]> {
  const { results } = await env.DB.prepare(
    `SELECT id, name, brand, address, lat, lng, pillars, max_kw, current, reviewed_at
     FROM station_submissions WHERE status = 'approved' ORDER BY id`
  ).all<{
    id: number; name: string; brand: string; address: string; lat: number; lng: number
    pillars: number | null; max_kw: number | null; current: Current | null; reviewed_at: number
  }>()
  return results.map((r) => ({
    id: COMMUNITY_ID_PREFIX + r.id,
    name: r.name,
    brand: r.brand,
    address: r.address,
    lat: r.lat,
    lng: r.lng,
    pillars: r.pillars,
    maxKw: r.max_kw,
    current: r.current,
    approvedAt: r.reviewed_at
  }))
}

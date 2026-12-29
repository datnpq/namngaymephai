// Truy vấn D1 cho Community. Điểm chỉ được cộng ở đây, phía máy chủ.
import type { Env, VerifiedUser } from './lib.ts'
import { HttpError } from './lib.ts'
import {
  badgesFor,
  DAILY_NAME_REPORT_LIMIT,
  DAILY_REPORT_LIMIT,
  defaultNickname,
  HIDDEN_NAME,
  levelFor,
  NAME_REPORTS_TO_HIDE,
  POINTS,
  reportsMatch,
  type Current,
  type PillarReport
} from '../src/community/rules.ts'
import { vehicleById, vehicleShares } from '../src/community/vehicles.ts'

interface UserRow {
  uid: string
  nickname: string
  points: number
  report_count: number
  confirmed_count: number
  first_count: number
  day_key: string
  day_count: number
  vehicle: string | null
  vehicle_public: number
  vehicle_bonus: number
  camp_bonus?: number
  public_id: string | null
  /** 0 bình thường, 1 đang ẩn, 2 đã duyệt là ổn (xem migrations/0006). */
  name_state: number
  blocked: number
}

interface ReportRow {
  id: number
  uid: string
  station_id: string
  pillars: number
  max_kw: number
  current: Current
  /** 0 chưa từng khớp, 1 đang khớp với người khác, 2 từng khớp (đã thưởng) nhưng số liệu vừa đổi. */
  confirmed: number
  updated_at: number
}

/** 0 giờ ngày 1 của tháng hiện tại theo giờ Việt Nam. */
export function vnMonthStart(now = Date.now()): number {
  const vn = new Date(now + 7 * 3600 * 1000)
  return Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), 1) - 7 * 3600 * 1000
}

export function vnDayKey(now = Date.now()): string {
  return new Date(now + 7 * 3600 * 1000).toISOString().slice(0, 10)
}

async function uidHash(uid: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const DELETED_MARK_TTL_MS = 2 * 24 * 3600 * 1000

/** Dọn dấu vết tài khoản đã xóa quá 2 ngày. Chạy cùng các thao tác ghi thường gặp, không đợi có người xóa tiếp. */
function purgeDeletedMarks(env: Env, now = Date.now()) {
  return env.DB.prepare('DELETE FROM deleted_accounts WHERE deleted_at < ?').bind(now - DELETED_MARK_TTL_MS)
}

interface DeletedMark {
  deleted_at: number
  day_key: string | null
  day_count: number
  submit_day: string
  submit_count: number
}

export async function ensureUser(env: Env, user: VerifiedUser): Promise<UserRow> {
  const existing = await env.DB.prepare('SELECT * FROM users WHERE uid = ?').bind(user.uid).first<UserRow>()
  if (existing) return existing
  // Chưa có hồ sơ: kiểm tra xem uid này vừa xóa tài khoản không. Phiên đăng nhập có từ trước lúc xóa
  // (máy khác còn token) không được tạo lại hồ sơ; đăng nhập lại sau đó thì được, và hạn mức
  // báo cáo trong ngày được giữ nguyên để xóa tài khoản không thành cách lách giới hạn.
  const mark = await env.DB.prepare('SELECT deleted_at, day_key, day_count, submit_day, submit_count FROM deleted_accounts WHERE uid_hash = ?')
    .bind(await uidHash(user.uid))
    .first<DeletedMark>()
  if (mark && user.authTime * 1000 <= mark.deleted_at) {
    throw new HttpError(401, 'Tài khoản này đã được xóa. Đăng nhập lại nếu bạn muốn tạo hồ sơ mới.')
  }
  await purgeDeletedMarks(env).run()
  await env.DB.prepare('INSERT OR IGNORE INTO users (uid, nickname, created_at, day_key, day_count, submit_day, submit_count) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(user.uid, defaultNickname(user.name, user.provider), Date.now(), mark?.day_key ?? '', mark?.day_count ?? 0,
      mark?.submit_day ?? '', mark?.submit_count ?? 0)
    .run()
  const row = await env.DB.prepare('SELECT * FROM users WHERE uid = ?').bind(user.uid).first<UserRow>()
  if (!row) throw new Error('Không tạo được hồ sơ')
  return row
}

/** Như ensureUser, nhưng từ chối tài khoản đang bị khoá. Dùng cho mọi thao tác ghi của thành viên. */
export async function requireActiveUser(env: Env, user: VerifiedUser): Promise<UserRow> {
  const row = await ensureUser(env, user)
  if (row.blocked) throw new HttpError(403, 'Tài khoản này đang bị khoá vì vi phạm điều khoản, không góp được nữa.')
  return row
}

/** Hồ sơ trả cho chính chủ. */
type Activity = { visits: number; camps: number; approved: number }

export async function memberProfile(env: Env, row: UserRow) {
  const totals = await env.DB.prepare(`
    SELECT (SELECT COUNT(*) FROM charge_visits WHERE uid = ?) AS visits,
           (SELECT COUNT(*) FROM camp_reports WHERE uid = ?) AS camps,
           (SELECT COUNT(*) FROM station_submissions WHERE uid = ? AND status = 'approved') AS approved
  `).bind(row.uid, row.uid, row.uid).first<Activity>()
  return publicProfile(row, totals ?? undefined)
}

export function publicProfile(row: UserRow, totals?: Activity) {
  const { level, next, progress } = levelFor(row.points)
  return {
    publicId: row.public_id,
    nickname: row.nickname,
    nameHidden: row.name_state === 1,
    points: row.points,
    level: level.name,
    nextLevel: next ? { name: next.name, min: next.min } : null,
    progress,
    reportCount: row.report_count,
    confirmedCount: row.confirmed_count,
    vehicle: vehicleById(row.vehicle)?.id ?? null,
    vehiclePublic: Boolean(row.vehicle_public),
    vehicleBonus: Boolean(row.vehicle_bonus),
    badges: badgesFor({
      ...totals,
      campBonus: Boolean(row.camp_bonus),
      reportCount: row.report_count,
      confirmedCount: row.confirmed_count,
      firstCount: row.first_count,
      hasVehicle: Boolean(vehicleById(row.vehicle))
    })
  }
}

export async function recentReports(env: Env, uid: string) {
  const { results } = await env.DB.prepare(
    'SELECT station_id, pillars, max_kw, current, confirmed, updated_at FROM reports WHERE uid = ? ORDER BY updated_at DESC LIMIT 20'
  )
    .bind(uid)
    .all<Omit<ReportRow, 'id' | 'uid'>>()
  return results.map((r) => ({
    stationId: r.station_id,
    pillars: r.pillars,
    maxKw: r.max_kw,
    current: r.current,
    confirmed: r.confirmed === 1,
    updatedAt: r.updated_at
  }))
}

export interface ReportOutcome {
  pointsEarned: number
  confirmed: boolean
  updated: boolean
}

// Kiểm tra và trừ lượt trong cùng một câu lệnh để gửi song song không vượt được hạn mức.
async function claimReportSlot(env: Env, uid: string) {
  const today = vnDayKey()
  const claim = await env.DB.prepare(
    `UPDATE users SET day_count = CASE WHEN day_key = ? THEN day_count + 1 ELSE 1 END, day_key = ?
     WHERE uid = ? AND (day_key <> ? OR day_count < ?)`
  ).bind(today, today, uid, today, DAILY_REPORT_LIMIT).run()
  if (!claim.meta.changes) {
    throw new HttpError(429, `Hôm nay bạn đã góp ${DAILY_REPORT_LIMIT} lần rồi, mai góp tiếp nhé!`)
  }
}

export async function submitReport(env: Env, user: VerifiedUser, report: PillarReport): Promise<ReportOutcome> {
  await requireActiveUser(env, user)
  await claimReportSlot(env, user.uid)

  const now = Date.now()
  const { results: existing } = await env.DB.prepare('SELECT * FROM reports WHERE station_id = ?')
    .bind(report.stationId)
    .all<ReportRow>()
  const mine = existing.find((r) => r.uid === user.uid)
  const others = existing.filter((r) => r.uid !== user.uid)
  // Báo cáo của tài khoản đã xóa không được dùng để xác nhận: nếu không, một người có thể
  // xóa tài khoản rồi tự khớp với chính báo cáo cũ của mình.
  const match = others.filter((r) => !r.uid.startsWith(DELETED_UID_PREFIX)).find((r) => reportsMatch(report, { pillars: r.pillars, maxKw: r.max_kw, current: r.current }))

  // Điểm chỉ được cộng khi chính batch này (một transaction) thấy báo cáo chưa được thưởng, nên các câu
  // cộng điểm phải chạy TRƯỚC câu ghi báo cáo. Gửi song song hoặc sửa qua sửa lại không nhận thưởng lần hai.
  const statements: D1PreparedStatement[] = [
    env.DB.prepare(
      `UPDATE users SET points = points + ?, report_count = report_count + 1,
         first_count = first_count + (CASE WHEN EXISTS (SELECT 1 FROM reports WHERE station_id = ?) THEN 0 ELSE 1 END)
       WHERE uid = ? AND NOT EXISTS (SELECT 1 FROM reports WHERE station_id = ? AND uid = ?)`
    ).bind(POINTS.report, report.stationId, user.uid, report.stationId, user.uid)
  ]
  if (match) {
    // Lần đầu khớp với báo cáo của người khác: cả hai được thưởng, mỗi báo cáo một lần duy nhất.
    statements.push(
      env.DB.prepare(
        `UPDATE users SET points = points + ?, confirmed_count = confirmed_count + 1
         WHERE uid = ? AND NOT EXISTS (SELECT 1 FROM reports WHERE station_id = ? AND uid = ? AND confirmed <> 0)`
      ).bind(POINTS.confirmed, user.uid, report.stationId, user.uid),
      env.DB.prepare(
        `UPDATE users SET points = points + ?, confirmed_count = confirmed_count + 1
         WHERE uid = ? AND EXISTS (SELECT 1 FROM reports WHERE id = ? AND confirmed = 0)`
      ).bind(POINTS.confirmed, match.uid, match.id),
      env.DB.prepare('UPDATE reports SET confirmed = 1 WHERE id = ?').bind(match.id)
    )
  }
  // INSERT ... SELECT FROM users: tài khoản vừa bị xóa thì không ghi lại uid.
  statements.push(
    env.DB.prepare(
      `INSERT INTO reports (uid, station_id, pillars, max_kw, current, confirmed, created_at, updated_at)
       SELECT uid, ?, ?, ?, ?, ?, ?, ? FROM users WHERE uid = ?
       ON CONFLICT(uid, station_id) DO UPDATE SET pillars = excluded.pillars, max_kw = excluded.max_kw,
         current = excluded.current, updated_at = excluded.updated_at,
         confirmed = CASE WHEN excluded.confirmed = 1 THEN 1 WHEN reports.confirmed = 0 THEN 0 ELSE 2 END`
    ).bind(report.stationId, report.pillars, report.maxKw, report.current, match ? 1 : 0, now, now, user.uid),
    purgeDeletedMarks(env, now)
  )

  // Thông tin hiển thị: ưu tiên dữ liệu đã xác nhận, nếu chưa có thì dùng báo cáo mới nhất.
  const shown = match ?? null
  const isConfirmed = Boolean(match) || others.some((r) => r.confirmed === 1)
  const factSource = shown
    ? { pillars: report.pillars, maxKw: Math.max(report.maxKw, shown.max_kw), current: report.current }
    : isConfirmed
      ? null
      : report
  if (factSource) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO station_facts (station_id, pillars, max_kw, current, confirmed, reports, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(station_id) DO UPDATE SET pillars = excluded.pillars, max_kw = excluded.max_kw,
           current = excluded.current, confirmed = excluded.confirmed, reports = excluded.reports, updated_at = excluded.updated_at`
      ).bind(report.stationId, factSource.pillars, factSource.maxKw, factSource.current, shown ? 1 : 0,
        others.length + 1, now)
    )
  } else {
    statements.push(
      env.DB.prepare('UPDATE station_facts SET reports = ?, updated_at = ? WHERE station_id = ?')
        .bind(others.length + 1, now, report.stationId)
    )
  }

  const done = await env.DB.batch(statements)
  const pointsEarned = (done[0].meta.changes ? POINTS.report : 0) + (match && done[1].meta.changes ? POINTS.confirmed : 0)
  return { pointsEarned, confirmed: Boolean(match), updated: Boolean(mine) }
}

export async function stationCommunity(env: Env, stationId: string) {
  const fact = await env.DB.prepare('SELECT * FROM station_facts WHERE station_id = ?').bind(stationId).first<{
    pillars: number; max_kw: number; current: Current; confirmed: number; reports: number; updated_at: number
  }>()
  return fact
    ? {
        pillars: fact.pillars,
        maxKw: fact.max_kw,
        current: fact.current,
        confirmed: Boolean(fact.confirmed),
        reports: fact.reports,
        updatedAt: fact.updated_at
      }
    : null
}

export async function allFacts(env: Env) {
  const { results } = await env.DB.prepare(
    'SELECT station_id, pillars, max_kw, current, confirmed FROM station_facts'
  ).all<{ station_id: string; pillars: number; max_kw: number; current: Current; confirmed: number }>()
  return Object.fromEntries(
    results.map((r) => [r.station_id, { pillars: r.pillars, maxKw: r.max_kw, current: r.current, confirmed: Boolean(r.confirmed) }])
  )
}

/** Tên và mã báo cáo của một dòng trên bảng xếp hạng. Tên đang ẩn thì không còn gì để báo nữa. */
function shownName(r: { public_id: string | null; nickname: string; name_state: number }) {
  return r.name_state === 1 ? { id: null, nickname: HIDDEN_NAME } : { id: r.public_id, nickname: r.nickname }
}

export async function leaderboard(env: Env) {
  const { results } = await env.DB.prepare(
    'SELECT public_id, nickname, name_state, points, report_count, vehicle, vehicle_public FROM users WHERE points > 0 AND blocked = 0 ORDER BY points DESC, report_count DESC LIMIT 20'
  ).all<{ public_id: string | null; nickname: string; name_state: number; points: number; report_count: number; vehicle: string | null; vehicle_public: number }>()
  return results.map((r, i) => ({
    rank: i + 1,
    ...shownName(r),
    points: r.points,
    reportCount: r.report_count,
    level: levelFor(r.points).level.name,
    // Chỉ hiện xe khi chính người đó bật "hiện xe trên bảng xếp hạng".
    vehicle: r.vehicle_public ? vehicleById(r.vehicle)?.label ?? null : null
  }))
}

/**
 * "Thợ săn trụ" của tháng: điểm từ trạm mới được duyệt trong tháng (đang còn trên bản đồ)
 * và từ báo cáo số trụ gửi lần đầu trong tháng. Tính từ dữ liệu gốc nên tự về 0 mỗi đầu tháng.
 */
export async function monthlyHunters(env: Env, now = Date.now()) {
  const since = vnMonthStart(now)
  const { results } = await env.DB.prepare(
    `SELECT u.public_id, u.nickname, u.name_state, SUM(x.points) AS points, SUM(x.stations) AS stations, SUM(x.reports) AS reports
     FROM (
       SELECT uid, reward AS points, 1 AS stations, 0 AS reports FROM station_submissions
         WHERE status = 'approved' AND reviewed_at >= ?
       UNION ALL
       SELECT c.uid, s.confirm_reward, 0, 0 FROM station_submission_confirmations c
         JOIN station_submissions s ON s.id = c.submission_id WHERE s.status = 'approved' AND s.reviewed_at >= ?
       UNION ALL
       SELECT uid, ?, 0, 1 FROM reports WHERE created_at >= ?
     ) x JOIN users u ON u.uid = x.uid AND u.blocked = 0
     GROUP BY u.uid ORDER BY points DESC, stations DESC, u.created_at LIMIT 10`
  ).bind(since, since, POINTS.report, since).all<{ public_id: string | null; nickname: string; name_state: number; points: number; stations: number; reports: number }>()
  return results.map((r, i) => ({ rank: i + 1, ...shownName(r), points: r.points, stations: r.stations, reports: r.reports }))
}

/** Thống kê ẩn danh: hãng xe thành viên đang chạy. */
export async function vehicleStats(env: Env) {
  const { results } = await env.DB.prepare(
    'SELECT vehicle, COUNT(*) AS n FROM users WHERE vehicle IS NOT NULL GROUP BY vehicle'
  ).all<{ vehicle: string; n: number }>()
  return vehicleShares(Object.fromEntries(results.map((r) => [r.vehicle, r.n])))
}

export interface ProfilePatch {
  nickname?: string
  vehicle?: string | null
  vehiclePublic?: boolean
}

/** Cập nhật hồ sơ; khai báo xe lần đầu được thưởng một lần. Trả về số điểm vừa nhận. */
export async function updateProfile(env: Env, user: VerifiedUser, patch: ProfilePatch): Promise<number> {
  await requireActiveUser(env, user)
  const sets: string[] = []
  const values: (string | number | null)[] = []
  if (patch.nickname !== undefined) {
    // Tên mới thì phải xét lại từ đầu; tên đang bị ẩn thì đổi tên không tự hiện lại.
    sets.push('nickname = ?', 'name_state = CASE name_state WHEN 2 THEN 0 ELSE name_state END')
    values.push(patch.nickname)
  }
  if (patch.vehicle !== undefined) {
    sets.push('vehicle = ?')
    values.push(patch.vehicle)
  }
  if (patch.vehiclePublic !== undefined) {
    sets.push('vehicle_public = ?')
    values.push(patch.vehiclePublic ? 1 : 0)
  }
  if (!sets.length) return 0
  const statements = [env.DB.prepare(`UPDATE users SET ${sets.join(', ')} WHERE uid = ?`).bind(...values, user.uid)]
  if (patch.vehicle) {
    // Điều kiện nằm trong SQL để gửi song song vẫn chỉ thưởng một lần.
    statements.push(
      env.DB.prepare('UPDATE users SET points = points + ?, vehicle_bonus = 1 WHERE uid = ? AND vehicle_bonus = 0')
        .bind(POINTS.vehicle, user.uid)
    )
  }
  const done = await env.DB.batch(statements)
  return done[1]?.meta.changes ? POINTS.vehicle : 0
}

// ---------- Báo cáo tên hiển thị ----------

/** Báo một tên không phù hợp. Đủ NAME_REPORTS_TO_HIDE người khác nhau báo cùng tên đó thì tên tự ẩn. */
export async function reportName(env: Env, user: VerifiedUser, publicId: unknown, now = Date.now()): Promise<{ hidden: boolean }> {
  if (typeof publicId !== 'string' || !/^[0-9a-f]{16}$/.test(publicId)) throw new HttpError(400, 'Không rõ bạn muốn báo tên nào')
  await requireActiveUser(env, user)
  const target = await env.DB.prepare('SELECT uid, nickname FROM users WHERE public_id = ?')
    .bind(publicId)
    .first<{ uid: string; nickname: string }>()
  if (!target) throw new HttpError(404, 'Thành viên này không còn trên bảng xếp hạng')
  if (target.uid === user.uid) throw new HttpError(400, 'Đây là tên của bạn, bạn đổi được ngay trong hồ sơ')
  const used = await env.DB.prepare('SELECT COUNT(*) AS n FROM name_reports WHERE reporter_uid = ? AND target_uid <> ? AND created_at > ?')
    .bind(user.uid, target.uid, now - 24 * 3600 * 1000)
    .first<{ n: number }>()
  if ((used?.n ?? 0) >= DAILY_NAME_REPORT_LIMIT) throw new HttpError(429, 'Hôm nay bạn đã báo nhiều tên rồi, mai báo tiếp nhé.')
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO name_reports (target_uid, reporter_uid, nickname, created_at)
       SELECT t.uid, u.uid, ?, ? FROM users t JOIN users u ON u.uid = ? WHERE t.uid = ?
       ON CONFLICT(target_uid, reporter_uid) DO UPDATE SET nickname = excluded.nickname, created_at = excluded.created_at`
    ).bind(target.nickname, now, user.uid, target.uid),
    env.DB.prepare(
      `UPDATE users SET name_state = 1 WHERE uid = ? AND name_state = 0 AND (
         SELECT COUNT(*) FROM name_reports r WHERE r.target_uid = users.uid AND r.nickname = users.nickname) >= ?`
    ).bind(target.uid, NAME_REPORTS_TO_HIDE)
  ])
  const after = await env.DB.prepare('SELECT name_state FROM users WHERE uid = ?').bind(target.uid).first<{ name_state: number }>()
  return { hidden: after?.name_state === 1 }
}

// ---------- Xóa tài khoản ----------

/** Tiền tố của mã ẩn danh thay cho uid trên các báo cáo còn giữ lại sau khi xóa tài khoản. */
export const DELETED_UID_PREFIX = 'deleted:'

export interface DeleteOutcome {
  /** Có hồ sơ để xóa hay không (gọi lại lần hai vẫn thành công, chỉ là không còn gì để xóa). */
  profileDeleted: boolean
  /** Số báo cáo được giữ lại dưới dạng ẩn danh. */
  reportsKept: number
}

/**
 * Xóa tài khoản Community của một người (App Store và Google Play bắt buộc phải có).
 *
 * - Bảng `users`: xóa hẳn cả dòng, gồm tên hiển thị, điểm, cấp bậc, huy hiệu, xe đã khai báo
 *   và hạn mức báo cáo trong ngày. Người đó biến mất khỏi bảng xếp hạng và thống kê hãng xe.
 * - Bảng `reports`: GIỮ số trụ / kW người đó đã góp để dữ liệu trạm vẫn dùng được, nhưng thay uid
 *   bằng một mã ngẫu nhiên `deleted:<hex>` riêng cho từng báo cáo. Mã này không suy ra từ uid (không băm), nên không ai,
 *   kể cả chúng ta, nối lại được báo cáo với tài khoản Google cũ. Mỗi lần xóa dùng một mã nên
 *   ràng buộc UNIQUE (uid, station_id) vẫn đúng mà không cần migration.
 * - Bảng `station_facts`: không chứa uid, giữ nguyên.
 * - Bảng `name_reports`: xóa cả báo cáo người đó gửi lẫn báo cáo về tên của họ.
 * - Trạm mới đã báo (`station_submissions`): bản bị từ chối và bản chờ duyệt thì xóa. Bản đã duyệt đang
 *   nằm trên bản đồ, và bản chờ duyệt mà người khác cũng đã xác nhận, được giữ ẩn danh như báo cáo;
 *   ghi chú gửi người duyệt bị xóa. Xác nhận của người đó cho trạm người khác báo bị xóa.
 *
 * Báo cáo ẩn danh vẫn được dùng để đối chiếu với báo cáo mới (không thì dữ liệu chờ xác nhận của
 * người đã xóa sẽ kẹt mãi). Hệ quả đã cân nhắc: xóa rồi đăng ký lại có thể tự "khớp" với báo cáo
 * cũ của mình. Chấp nhận được vì xóa tài khoản làm mất toàn bộ điểm, và việc đó không lợi hơn
 * dùng hai tài khoản Google. Phần thưởng cho phía ẩn danh tự rơi vào hư không (không còn dòng users).
 *
 * Hàm này không gọi ensureUser: gọi lặp lại không tạo lại hồ sơ.
 */

export async function deleteAccount(env: Env, uid: string): Promise<DeleteOutcome> {
  const now = Date.now()
  const hash = await uidHash(uid)
  const me = await env.DB.prepare('SELECT day_key, day_count, submit_day, submit_count FROM users WHERE uid = ?')
    .bind(uid)
    .first<Omit<DeletedMark, 'deleted_at'>>()
  const statements = [
    // Mỗi báo cáo một mã ngẫu nhiên riêng, để các báo cáo giữ lại không nối được thành dấu vết của một người.
    env.DB.prepare("UPDATE reports SET uid = ? || lower(hex(randomblob(16))) WHERE uid = ?").bind(DELETED_UID_PREFIX, uid),
    env.DB.prepare('DELETE FROM users WHERE uid = ?').bind(uid),
    env.DB.prepare('DELETE FROM name_reports WHERE target_uid = ? OR reporter_uid = ?').bind(uid, uid),
    purgeDeletedMarks(env, now),
    // Gọi lặp lại (không còn hồ sơ) chỉ cập nhật thời điểm, giữ hạn mức đã ghi.
    me
      ? env.DB.prepare(
          `INSERT INTO deleted_accounts (uid_hash, deleted_at, day_key, day_count, submit_day, submit_count) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(uid_hash) DO UPDATE SET deleted_at = excluded.deleted_at, day_key = excluded.day_key, day_count = excluded.day_count,
             submit_day = excluded.submit_day, submit_count = excluded.submit_count`
        ).bind(hash, now, me.day_key, me.day_count, me.submit_day, me.submit_count)
      : env.DB.prepare(
          `INSERT INTO deleted_accounts (uid_hash, deleted_at) VALUES (?, ?)
           ON CONFLICT(uid_hash) DO UPDATE SET deleted_at = excluded.deleted_at`
        ).bind(hash, now),
    // Trạm mới đã báo. Thứ tự quan trọng: bỏ xác nhận của mình trước, rồi mới xét bản nào có người khác xác nhận.
    env.DB.prepare('DELETE FROM station_submission_confirmations WHERE uid = ?').bind(uid),
    env.DB.prepare(
      `DELETE FROM station_submissions WHERE uid = ? AND (status = 'rejected' OR (status = 'pending' AND NOT EXISTS (
         SELECT 1 FROM station_submission_confirmations c WHERE c.submission_id = station_submissions.id)))`
    ).bind(uid),
    env.DB.prepare('DELETE FROM station_submission_confirmations WHERE submission_id NOT IN (SELECT id FROM station_submissions)'),
    env.DB.prepare('UPDATE station_submissions SET uid = ? || lower(hex(randomblob(16))), note = NULL WHERE uid = ?')
      .bind(DELETED_UID_PREFIX, uid)
  ]
  const [reports, users] = await env.DB.batch(statements)
  return { profileDeleted: (users.meta.changes ?? 0) > 0, reportsKept: reports.meta.changes ?? 0 }
}

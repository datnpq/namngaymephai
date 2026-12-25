// Duyệt "Báo trạm mới". Mặc định làm việc trên D1 cục bộ; muốn đụng dữ liệu thật phải ghi rõ --remote.
//
//   node scripts/review-submissions.mjs                      # liệt kê trạm chờ duyệt (cục bộ)
//   node scripts/review-submissions.mjs --remote             # liệt kê trên production
//   node scripts/review-submissions.mjs approve 12 --remote  # duyệt: hiện trên bản đồ + cộng điểm
//   node scripts/review-submissions.mjs reject 12 --remote   # từ chối, hoặc gỡ trạm đã duyệt bị báo sai
//
// Trước khi dùng --remote: đặt CLOUDFLARE_ACCOUNT_ID như trong CLAUDE.md.
// An toàn: SQL chỉ chứa id đã kiểm là số nguyên, không bao giờ chứa chữ người dùng gõ; chạy wrangler
// không qua shell; mọi thứ in ra đều được lọc ký tự điều khiển.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

const DATABASE = 'namngaymephai-community'
const ROOT = fileURLToPath(new URL('..', import.meta.url))

export const LIST_SQL = `SELECT s.id, s.name, s.brand, s.address, s.lat, s.lng, s.pillars, s.max_kw, s.current, s.note, s.created_at,
  (SELECT json_group_array(c.name || ' [' || c.brand || ']') FROM station_submission_confirmations c WHERE c.submission_id = s.id) AS confirmations
  FROM station_submissions s WHERE s.status = 'pending' ORDER BY s.id LIMIT 50`

export function parseId(value) {
  if (!/^[1-9]\d{0,14}$/.test(value ?? '')) throw new Error('Mã đề xuất phải là số nguyên dương, ví dụ: approve 12')
  return Number(value)
}

/** Một câu UPDATE duy nhất; trigger trong migrations/0005 cộng điểm trong cùng câu lệnh đó. */
export function reviewSql(action, id, now = Date.now()) {
  if (action !== 'approve' && action !== 'reject') throw new Error('Chỉ có approve hoặc reject')
  const status = action === 'approve' ? 'approved' : 'rejected'
  return `UPDATE station_submissions SET status = '${status}', reviewed_at = ${Math.trunc(now)}
  WHERE id = ${parseId(String(id))} AND status <> '${status}' RETURNING id`
}

export const statusSql = (id) => `SELECT status FROM station_submissions WHERE id = ${parseId(String(id))}`

/** Chữ người dùng gõ không được điều khiển terminal: bỏ ESC, xuống dòng, ký tự ẩn và đảo chiều. */
export function safeText(value) {
  return String(value ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '\uFFFD')
}

export function parseArgs(argv) {
  const flags = argv.filter((a) => a.startsWith('-'))
  const words = argv.filter((a) => !a.startsWith('-'))
  const unknown = flags.find((f) => f !== '--remote' && f !== '--local')
  if (unknown) throw new Error(`Không hiểu tùy chọn ${safeText(unknown)}`)
  if (flags.includes('--remote') && flags.includes('--local')) throw new Error('Chọn một trong --local và --remote')
  const [action = 'list', id, ...rest] = words
  if (!['list', 'approve', 'reject'].includes(action) || rest.length || (action === 'list' && id)) {
    throw new Error('Cách dùng: review-submissions.mjs [list | approve <id> | reject <id>] [--remote]')
  }
  return { action, id: action === 'list' ? null : parseId(id), remote: flags.includes('--remote') }
}

export function formatSubmission(row, nearby = []) {
  const specs = [row.pillars && `${row.pillars} trụ`, row.current, row.max_kw && `${row.max_kw} kW`].filter(Boolean).join(' · ')
  const confirmations = JSON.parse(row.confirmations || '[]')
  return [
    `#${Number(row.id)}  ${safeText(row.name)}  [${safeText(row.brand)}]`,
    `    Địa chỉ : ${safeText(row.address)}`,
    `    Vị trí  : https://www.google.com/maps/search/?api=1&query=${Number(row.lat)},${Number(row.lng)}`,
    `    Trụ     : ${safeText(specs) || 'không ghi'}`,
    row.note && `    Ghi chú : ${safeText(row.note)}`,
    `    Gửi lúc : ${new Date(Number(row.created_at)).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`,
    confirmations.length > 0 && `    Người khác cũng báo (${confirmations.length}): ${confirmations.map(safeText).join('; ')}`,
    ...nearby.map((s) => `    ! Cách ${s.meters} m đã có ${safeText(s.id)}: ${safeText(s.name)} [${safeText(s.brand)}]`)
  ].filter(Boolean).join('\n')
}

export function query(sql, remote) {
  const cli = `${ROOT}node_modules/wrangler/bin/wrangler.js`
  if (!existsSync(cli)) throw new Error('Chưa có wrangler, chạy npm ci trước.')
  const run = spawnSync(
    process.execPath,
    [cli, 'd1', 'execute', DATABASE, remote ? '--remote' : '--local', '--json', '--command', sql.replace(/\s+/g, ' ')],
    { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }
  )
  if (run.error) throw run.error
  if (run.status !== 0) {
    const detail = (run.stderr || run.stdout).split('\n').map(safeText).join('\n')
    throw new Error(`wrangler báo lỗi (mã ${run.status}):\n${detail}`)
  }
  return JSON.parse(run.stdout)[0].results
}

function loadStations() {
  try {
    return JSON.parse(readFileSync(`${ROOT}public/data/stations.json`, 'utf8')).stations
  } catch {
    console.warn('Không đọc được public/data/stations.json nên không so trùng với trạm có sẵn.')
    return []
  }
}

function nearbyStations(row, stations) {
  const lngMeters = 111195 * Math.cos((row.lat * Math.PI) / 180)
  return stations
    .map((s) => ({ ...s, meters: Math.round(Math.hypot((s.lat - row.lat) * 111195, (s.lng - row.lng) * lngMeters)) }))
    .filter((s) => s.meters <= 150)
    .sort((a, b) => a.meters - b.meters)
    .slice(0, 5)
}

function main() {
  const { action, id, remote } = parseArgs(process.argv.slice(2))
  console.log(remote ? '== PRODUCTION (--remote) ==' : '== D1 cục bộ (thêm --remote để làm trên production) ==')
  if (action === 'list') {
    const rows = query(LIST_SQL, remote)
    if (!rows.length) return console.log('Không có trạm nào chờ duyệt.')
    const stations = loadStations()
    for (const row of rows) console.log(`\n${formatSubmission(row, nearbyStations(row, stations))}`)
    return console.log(`\n${rows.length} trạm chờ duyệt${rows.length === 50 ? ' (chỉ hiện 50 trạm đầu)' : ''}.`)
  }
  const changed = query(reviewSql(action, id), remote)
  if (changed.length) {
    return console.log(action === 'approve'
      ? `Đã duyệt #${id}: hiện trên bản đồ với mã cm-${id} trong vòng vài phút, điểm đã cộng (nếu chưa cộng trước đó).`
      : `Đã từ chối / gỡ #${id}.`)
  }
  const [row] = query(statusSql(id), remote)
  if (!row) throw new Error(`Không có đề xuất #${id}.`)
  console.log(`#${id} đã ở trạng thái ${safeText(row.status)} từ trước, không có gì thay đổi.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main()
  } catch (err) {
    console.error(String(err instanceof Error ? err.message : err).split('\n').map(safeText).join('\n'))
    process.exitCode = 1
  }
}

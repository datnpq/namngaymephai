// Duyệt tên hiển thị bị báo cáo. Mặc định D1 cục bộ; dữ liệu thật phải ghi rõ --remote.
//
//   node scripts/review-names.mjs --remote                          # tên bị báo, đang ẩn hoặc tài khoản bị khoá
//   node scripts/review-names.mjs hide 0123456789abcdef --remote    # ẩn tên
//   node scripts/review-names.mjs show 0123456789abcdef --remote    # tên ổn: hiện lại, báo thêm không tự ẩn nữa
//   node scripts/review-names.mjs block 0123456789abcdef --remote   # khoá: không góp được, rời bảng xếp hạng
//   node scripts/review-names.mjs unblock 0123456789abcdef --remote
//
// Trước khi dùng --remote: đặt CLOUDFLARE_ACCOUNT_ID như trong CLAUDE.md.
// SQL chỉ chứa mã đã kiểm là 16 ký tự hex, không bao giờ chứa chữ người dùng gõ. Không in uid.
import { pathToFileURL } from 'node:url'
import { query, safeText } from './review-submissions.mjs'

const CHANGES = { hide: 'name_state = 1', show: 'name_state = 2', block: 'blocked = 1', unblock: 'blocked = 0' }

export const LIST_SQL = `SELECT u.public_id, u.nickname, u.name_state, u.blocked, u.points,
  (SELECT COUNT(*) FROM name_reports r WHERE r.target_uid = u.uid AND r.nickname = u.nickname) AS reports
  FROM users u WHERE u.blocked = 1 OR u.name_state = 1 OR (u.name_state = 0 AND EXISTS (
    SELECT 1 FROM name_reports r WHERE r.target_uid = u.uid AND r.nickname = u.nickname))
  ORDER BY reports DESC LIMIT 100`

export function changeSql(action, id) {
  if (!Object.hasOwn(CHANGES, action)) throw new Error('Chỉ có hide, show, block hoặc unblock')
  if (!/^[0-9a-f]{16}$/.test(id ?? '')) throw new Error('Mã thành viên phải là 16 ký tự hex, lấy từ danh sách')
  return `UPDATE users SET ${CHANGES[action]} WHERE public_id = '${id}' RETURNING nickname`
}

function main() {
  const argv = process.argv.slice(2)
  const flags = argv.filter((a) => a.startsWith('-'))
  if (flags.some((f) => f !== '--remote' && f !== '--local') || flags.length > 1) throw new Error('Chỉ nhận --local hoặc --remote')
  const remote = flags[0] === '--remote'
  const [action = 'list', id, ...rest] = argv.filter((a) => !a.startsWith('-'))
  if (rest.length || (action === 'list' && id)) throw new Error('Cách dùng: review-names.mjs [list | hide|show|block|unblock <mã>] [--remote]')
  const sql = action === 'list' ? LIST_SQL : changeSql(action, id)
  console.log(remote ? '== PRODUCTION (--remote) ==' : '== D1 cục bộ (thêm --remote để làm trên production) ==')
  const rows = query(sql, remote)
  if (action !== 'list') {
    if (!rows.length) throw new Error(`Không có thành viên ${id}.`)
    return console.log(`Đã ${action}: ${safeText(rows[0].nickname)}`)
  }
  if (!rows.length) return console.log('Không có tên nào cần xem.')
  for (const r of rows) {
    const state = [r.name_state === 1 && 'đang ẩn', r.blocked && 'đã khoá'].filter(Boolean).join(', ') || 'đang hiện'
    console.log(`${r.public_id}  ${safeText(r.nickname)}  · ${Number(r.reports)} người báo · ${state} · ${Number(r.points)} điểm`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main()
  } catch (err) {
    console.error(String(err instanceof Error ? err.message : err).split('\n').map(safeText).join('\n'))
    process.exitCode = 1
  }
}

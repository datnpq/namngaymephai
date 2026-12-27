// node --experimental-strip-types scripts/review-places.mjs list [--remote]
import { query, parseId, safeText } from './review-submissions.mjs'
import { pilot } from '../src/community/pilot.ts'
import { pathToFileURL } from 'node:url'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export function moderate(action, rawId, code) {
  const id = parseId(rawId)
  if (action === 'approve') {
    if (!/^LR-[0-9A-F]{8}-[0-9A-F]{4}$/.test(code ?? '')) throw Error('Nhập mã đọc được trên trang chính thức của đúng chi nhánh.')
    return `UPDATE place_claims SET status='verified',reviewed_at=${Date.now()}
      WHERE id=${id} AND status='pending' AND challenge='${code}'
      AND uid IN (SELECT uid FROM users WHERE blocked=0) RETURNING id,status`
  }
  if (action !== 'reject' && action !== 'revoke') throw Error('list | photo ID | approve ID CODE | reject ID | revoke ID')
  return `UPDATE place_claims SET status='${action === 'reject' ? 'rejected' : 'revoked'}',reviewed_at=${Date.now()}
    WHERE id=${id} AND status='${action === 'reject' ? 'pending' : 'verified'}' RETURNING id,status`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [action = 'list',id,code] = process.argv.slice(2).filter(arg => arg !== '--remote')
  const run = sql => query(sql,process.argv.includes('--remote'))
  if (action === 'list') {
    for (const row of run("SELECT id,place,status,proof FROM place_claims WHERE status IN ('pending','verified') ORDER BY id")) {
      const p = pilot.get(row.place)
      console.log('#'+row.id,row.status,p?.name,p?.address,safeText(row.proof))
    }
  } else if (action === 'photo') {
    const [row] = run("SELECT photo FROM place_claims WHERE status='pending' AND id="+parseId(id))
    if (!row) throw Error('Không có yêu cầu đang chờ')
    const path = join(mkdtempSync(join(tmpdir(),'nnmp-review-')),'front.jpg')
    writeFileSync(path,Buffer.from(row.photo,'base64'),{mode:0o600})
    console.log(path)
  } else {
    const result = run(moderate(action,id,code))
    if (!result.length) throw Error('Không đổi trạng thái. Kiểm tra lại mã, yêu cầu và tài khoản.')
    console.log(result)
  }
}

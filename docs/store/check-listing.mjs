// Kiểm tra giới hạn độ dài của văn bản listing trong play-listing.md và app-store-listing.md.
// Chạy: node docs/store/check-listing.mjs
// Mỗi khối cần kiểm có một dòng chú thích ngay phía trên:
//   <!-- field: <tên> | max: <số> | unit: chars|bytes | forbid: từ1,từ2 -->
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const files = ['play-listing.md', 'app-store-listing.md']
const pattern = /<!--\s*field:\s*([^|]+?)\s*\|(.*?)-->\s*\r?\n```text\r?\n([\s\S]*?)\r?\n```/g

let failed = 0
let count = 0
for (const file of files) {
  const text = readFileSync(join(here, file), 'utf8')
  for (const match of text.matchAll(pattern)) {
    const [, name, rawOptions, rawValue] = match
    const options = Object.fromEntries(
      rawOptions.split('|').map((part) => part.split(':').map((s) => s.trim())).filter((pair) => pair.length === 2)
    )
    // Cửa hàng lưu chữ ở dạng dựng sẵn (NFC), nên đếm theo dạng đó.
    const value = rawValue.normalize('NFC').trim()
    const max = Number(options.max)
    const unit = options.unit === 'bytes' ? 'bytes' : 'chars'
    const size = unit === 'bytes' ? Buffer.byteLength(value, 'utf8') : [...value].length
    const problems = []
    if (!Number.isFinite(max)) problems.push('thiếu max')
    else if (size > max) problems.push(`dài quá ${size - max} ${unit}`)
    if (!value) problems.push('trống')
    if (value.includes('[[')) problems.push('còn chỗ trống [[...]]')
    const lower = value.toLowerCase()
    for (const word of (options.forbid ?? '').split(',').map((w) => w.trim().toLowerCase()).filter(Boolean)) {
      const found = name.endsWith('.keywords') ? lower.split(',').some((k) => k.trim().split(/\s+/).includes(word)) : lower.includes(word)
      if (found) problems.push(`chứa từ không nên có: "${word}"`)
    }
    if (name.endsWith('.keywords')) {
      for (const keyword of value.split(',')) {
        if (keyword !== keyword.trim()) problems.push(`từ khoá có dấu cách thừa: "${keyword}"`)
        if ([...keyword.trim()].length <= 2 && keyword.trim().toLowerCase() !== 'ev') problems.push(`từ khoá quá ngắn: "${keyword}"`)
      }
    }
    count++
    if (problems.length) failed++
    console.log(`${problems.length ? 'LỖI' : 'ok '}  ${name.padEnd(22)} ${String(size).padStart(4)}/${max} ${unit}${problems.length ? '  → ' + problems.join('; ') : ''}`)
  }
}

if (count === 0) {
  console.error('Không tìm thấy khối nào để kiểm.')
  process.exit(1)
}
console.log(failed ? `\n${failed}/${count} mục chưa đạt.` : `\nCả ${count} mục đều trong giới hạn.`)
process.exit(failed ? 1 : 0)

// Danh bạ công khai, lấy mẫu trang đầu từng tỉnh. Không lưu số điện thoại.
import { readFileSync, existsSync, writeFileSync, renameSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { createHash } from 'node:crypto'
import { inCountryBounds } from './lib/normalize.mjs'

const file = new URL('./raw/vinfast-swap.json', import.meta.url)
const items = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).items : []
const known = new Set(items.map(p => p.path))
const catalog = '/dich-vu/tu-doi-pin'
let next = 0
async function html(path) {
  next = Math.max(next, Date.now()) + 420
  await sleep(next - Date.now())
  const res = await fetch('https://places.vn' + path, {
    signal: AbortSignal.timeout(18000),
    headers: {'User-Agent':'NamNgayMePhai/1.0 (+https://namngaymephai.com)'}
  })
  if (res.status === 404) return ''
  if (!res.ok) throw Error('Places HTTP ' + res.status)
  return res.text()
}

function save() {
  if (!items.length) return
  const tmp = new URL(file.href + '.tmp')
  writeFileSync(tmp, JSON.stringify({fetchedAt:new Date().toISOString(), items:items.sort((a,b)=>a.id.localeCompare(b.id))},null,2))
  renameSync(tmp,file)
}

const provinces = [...(await html(catalog)).matchAll(/khu-vuc=([a-z-]+)"[^>]+>([^<]+)<span/g)]
  .filter(([,slug])=> !/^(phuong-|xa-|nha-trang)/.test(slug))
if (!provinces.length) throw Error('Thiếu danh mục tỉnh')
async function collect() {
  while (provinces.length) {
    const [, slug, province] = provinces.shift()
    const page = await html(catalog + '?khu-vuc=' + slug)
    const paths = [...page.matchAll(/href="(\/[a-z0-9/-]+\/tu-doi-pin-vinfast[a-z0-9-]*\.html)"/g)]
    for (const [, path] of paths) {
      if (!path.startsWith('/' + slug + '/') || known.has(path)) continue
      known.add(path)
      const detail = await html(path)
      const json = detail.match(/\{"@context":"https:\/\/schema.org","@type":"LocalBusiness"[^<]+(?=<\/script>)/)?.[0]
      if (!json) continue
      const data = JSON.parse(json)
      const address = data.address?.streetAddress?.trim()
      const lat = data.geo?.latitude, lng = data.geo?.longitude
      if (!/^Tủ đổi pin VinFast\b/i.test(data.name) || !address || data.url !== 'https://places.vn'+path ||
        !Number.isFinite(lat) || !Number.isFinite(lng) || !inCountryBounds({country:'VN',lat,lng})) continue
      if (/nội bộ|thử nghiệm|ngừng hoạt động|\btest\b/i.test(data.name+' '+address)) continue
      const id = createHash('sha256').update(path).digest('hex').slice(0,14)
      items.push({id, path, lat, lng, address, province, name:data.name.trim()})
    }
    save()
    console.log(slug, paths.length, 'total',items.length)
  }
}
await Promise.all(Array.from({length:3},collect))
if (!items.length) throw Error('Không lấy được điểm nào')

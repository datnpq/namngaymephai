// Chỉ chạy trên máy nhập dữ liệu. Không đưa DILAB_API_KEY vào Vite.
import { writeFileSync, renameSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const key = process.env.DILAB_API_KEY
if (!key) throw Error('Thiếu DILAB_API_KEY')
const output = new URL('./raw/dilab-fuel.json', import.meta.url)
let calls = 0, attribution
const sites = new Map()
async function request(query) {
  for (let n=0; n<5; n++) {
    if (calls++) await sleep(1100)
    const res = await fetch('https://api.dilab.vn/v1/open/stations?' + new URLSearchParams(query), {
      headers: { Authorization: 'Bearer ' + key }, redirect: 'error', signal: AbortSignal.timeout(30000)
    })
    if (res.status === 429 || res.status >= 500) {
      await sleep(1000 * (Number(res.headers.get('retry-after')) || 15))
      continue
    }
    if (!res.ok) throw Error('HTTP ' + res.status)
    const {success, payload} = await res.json()
    if (!success || !Array.isArray(payload?.items)) throw Error('Sai dữ liệu DiLab')
    return payload
  }
  throw Error('DiLab quá tải')
}

async function collect(box, depth=0) {
  const {items, truncated, total, attribution: credit} = await request({type:'fuel', bbox:box.join(','), limit:500})
  if (credit) attribution = credit
  if (!depth) console.log('DiLab fuel', total)
  for (const s of items) {
    if (s.type !== 'fuel' || !s.id) throw Error('Sai loại hoặc thiếu mã')
    const {id, name, address, lat, lng, brand, operator, province_name, fuels, opening_hours, is_24h} = s
    sites.set(id, {id, name, address, lat, lng, brand, operator, province_name, fuels, opening_hours, is_24h})
  }
  if (truncated || total>items.length) {
    if (depth>=20) throw Error('Còn vùng bị cắt')
    const axis = box[2]-box[0] > box[3]-box[1] ? 0 : 1
    const mid = (box[axis]+box[axis+2])/2
    const left = [...box], right = [...box]
    left[axis+2]=right[axis]=mid
    await collect(left,depth+1)
    await collect(right,depth+1)
  }
  if (!depth && sites.size !== total) throw Error('Thiếu điểm: '+sites.size+'/'+total)
}
await collect([102,8,110,24])
if (!sites.size || !attribution) throw Error('Thiếu dữ liệu hoặc nguồn')
const tmp = new URL(output.href + '.tmp')
writeFileSync(tmp, JSON.stringify({fetchedAt:new Date().toISOString(),attribution,items:[...sites.values()].sort((a,b)=>a.id-b.id)}))
renameSync(tmp,output)
console.log('Saved',sites.size,attribution)

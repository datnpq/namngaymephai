// Bản đồ “Mạng lưới đổi Pin” trên https://selex.vn/
import { writeFileSync } from 'node:fs'
const res = await fetch('https://api.selex.vn/services/bssservice/api/v2/public/stores')
if (!res.ok) throw Error('Selex HTTP ' + res.status)
const rows = await res.json()
if (!Array.isArray(rows) || !rows.length) throw Error('Thiếu danh sách Selex')
const items = rows.map(({id, name, address, longitude, latitude}) =>
  ({id, name, address, lng: longitude, lat: latitude}))
writeFileSync(new URL('./raw/selex.json', import.meta.url),
  JSON.stringify({ fetchedAt: new Date().toISOString(), items }))

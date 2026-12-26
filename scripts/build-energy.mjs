// node --experimental-strip-types scripts/build-energy.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { inCountryBounds, extractProvince } from './lib/normalize.mjs'
import { haversineKm } from '../src/utils/distance.ts'

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const grid = new Map()
const cell = n => Math.floor(n * 100)
for (const s of read('../public/data/stations.json').stations) {
  if (s.country !== 'VN') continue
  const key = cell(s.lat) + ',' + cell(s.lng)
  if (!grid.has(key)) grid.set(key, [])
  grid.get(key).push(s)
}

function attachNearest(p) {
  let min = 0.8
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const key = (cell(p.lat) + i) + ',' + (cell(p.lng) + j)
      for (const s of grid.get(key) ?? []) {
        const km = haversineKm(s, p)
        if (km > min) continue
        min = km
        p.nearStationId = s.id
        p.nearStationKm = +km.toFixed(3)
      }
    }
  }
}

function swapProvince(address) {
  if (/Hưng Yên/i.test(address)) return 'Hưng Yên'
  if (/Huế/i.test(address)) return 'Huế'
  if (/HCM|Q\.7|Quận Tân Bình|Bình Thạnh|Quận Bình Tân/i.test(address)) return 'TP. Hồ Chí Minh'
  return extractProvince('VN', address)
}

const clean = text => text?.normalize('NFC').trim() || ''
for (const kind of ['fuel', 'swap']) {
  const fuel = kind === 'fuel'
  const source = fuel ? 'dilab-fuel' : 'selex'
  const {items, fetchedAt, attribution} = read('./raw/' + source + '.json')
  const extra = fuel ? null : read('./raw/vinfast-swap.json')
  const places = []
  const seen = new Set()
  for (const row of items.sort((a,b) => a.id - b.id)) {
    const {lat, lng} = row
    const name = clean(row.name)
    const address = clean(row.address)
    if (!fuel && /nội bộ|văn phòng/i.test(name + ' ' + address)) continue
    const id = source + '-' + row.id
    if (!name || !row.id || !Number.isFinite(lat) || !Number.isFinite(lng) ||
        !inCountryBounds({country:'VN', lat, lng})) throw Error('Sai dữ liệu ' + id)
    const point = lat + ',' + lng
    if (seen.has(id) || seen.has(point)) continue
    if (!fuel && places.some(p => p.address === address && haversineKm(p, row) < 0.05)) continue
    seen.add(id)
    seen.add(point)
    const province = fuel ? clean(row.province_name).replace(/^(Tỉnh |Thành phố )/, '') :
      swapProvince(address)
    const brand = fuel ? clean(row.brand) || clean(row.operator) : 'Selex'
    const openHours = row.is_24h ? '24/7' : clean(row.opening_hours)
    const tags = fuel ? [...new Set(row.fuels || [])] : [brand]
    if (openHours === '24/7') tags.push('24/7')
    const p = {id, kind, country:'VN', name, brand, address, province, lat, lng, openHours, tags}
    attachNearest(p)
    places.push(p)
  }
  for (const row of extra?.items ?? []) {
    const {lat, lng, province, path} = row
    const address = clean(row.address).replace(/[, ]+$/, '')
    const id = 'vf-swap-' + row.id
    const point = lat + ',' + lng
    if (!/^Tủ đổi pin VinFast/i.test(row.name) || !address || !inCountryBounds({country:'VN', lat, lng}) ||
        !/^\/[a-z0-9/-]+\/tu-doi-pin-vinfast[a-z0-9-]*\.html$/.test(path)) throw Error('Sai dữ liệu ' + id)
    if (seen.has(id) || seen.has(point) || places.some(p => p.brand === 'VinFast' &&
        haversineKm(p,row) < 0.035 && p.address.toLowerCase() === address.toLowerCase())) continue
    seen.add(id)
    seen.add(point)
    const p = {id, kind, country:'VN', name:'Tủ đổi pin VinFast · ' + province,
      brand:'VinFast', address, province, lat, lng, tags:['VinFast'], sourcePath:path}
    attachNearest(p)
    places.push(p)
  }
  // Ưu tiên địa chỉ cụ thể khi chưa có vị trí người dùng.
  if (fuel) places.sort((a,b) => Number(Boolean(b.address)) - Number(Boolean(a.address)))
  if (!places.length) throw Error('Thiếu ' + kind)
  writeFileSync(new URL('../public/data/' + kind + '.json', import.meta.url),
    JSON.stringify({updatedAt:extra && extra.fetchedAt > fetchedAt ? extra.fetchedAt : fetchedAt, attribution:attribution || 'Selex Motors, Places.vn', places}))
  console.log(kind, places.length, 'gần trạm sạc', places.filter(p => p.nearStationId).length)
}

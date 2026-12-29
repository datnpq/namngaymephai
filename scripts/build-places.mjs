// Build public/data/cafes.json and public/data/food.json from HOTOSM Vietnam POIs
// Usage: node scripts/build-places.mjs [path/to/points_of_interest.geojson]

import { applyPilot } from './lib/pilot.mjs'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inCountryBounds, isTestRecord, normalizeFold } from './lib/normalize.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const defaultPoiPath =
  'C:/Users/Admin/.gemini/antigravity-cli/brain/acfc8a47-fc92-4857-a0df-43fae442d9a9/scratch/vnm-poi/points_of_interest.geojson'
const poiPath = process.argv[2] || defaultPoiPath
const stationsPath = join(here, '..', 'public', 'data', 'stations.json')

const ADM1_TO_VI = {
  'An Giang': 'An Giang',
  'Ba Ria - Vung Tau': 'Bà Rịa - Vũng Tàu',
  'Bac Giang': 'Bắc Giang',
  'Bac Kan': 'Bắc Kạn',
  'Bac Lieu': 'Bạc Liêu',
  'Bac Ninh': 'Bắc Ninh',
  'Ben Tre': 'Bến Tre',
  'Binh Dinh': 'Bình Định',
  'Binh Duong': 'Bình Dương',
  'Binh Phuoc': 'Bình Phước',
  'Binh Thuan': 'Bình Thuận',
  'Ca Mau': 'Cà Mau',
  'Can Tho city': 'Cần Thơ',
  'Cao Bang': 'Cao Bằng',
  'Da Nang city': 'Đà Nẵng',
  'Dak Lak': 'Đắk Lắk',
  'Dak Nong': 'Đắk Nông',
  'Dien Bien': 'Điện Biên',
  'Dong Nai': 'Đồng Nai',
  'Dong Thap': 'Đồng Tháp',
  'Gia Lai': 'Gia Lai',
  'Ha Giang': 'Hà Giang',
  'Ha Nam': 'Hà Nam',
  'Ha Noi': 'Hà Nội',
  'Ha Tinh': 'Hà Tĩnh',
  'Hai Duong': 'Hải Dương',
  'Hai Phong city': 'Hải Phòng',
  'Hau Giang': 'Hậu Giang',
  'Ho Chi Minh city': 'TP. Hồ Chí Minh',
  'Hoa Binh': 'Hòa Bình',
  'Hung Yen': 'Hưng Yên',
  'Khanh Hoa': 'Khánh Hòa',
  'Kien Giang': 'Kiên Giang',
  'Kon Tum': 'Kon Tum',
  'Lai Chau': 'Lai Châu',
  'Lam Dong': 'Lâm Đồng',
  'Lang Son': 'Lạng Sơn',
  'Lao Cai': 'Lào Cai',
  'Long An': 'Long An',
  'Nam Dinh': 'Nam Định',
  'Nghe An': 'Nghệ An',
  'Ninh Binh': 'Ninh Bình',
  'Ninh Thuan': 'Ninh Thuận',
  'Phu Tho': 'Phú Thọ',
  'Phu Yen': 'Phú Yên',
  'Quang Binh': 'Quảng Bình',
  'Quang Nam': 'Quảng Nam',
  'Quang Ngai': 'Quảng Ngãi',
  'Quang Ninh': 'Quảng Ninh',
  'Quang Tri': 'Quảng Trị',
  'Soc Trang': 'Sóc Trăng',
  'Son La': 'Sơn La',
  'Tay Ninh': 'Tây Ninh',
  'Thai Binh': 'Thái Bình',
  'Thai Nguyen': 'Thái Nguyên',
  'Thanh Hoa': 'Thanh Hóa',
  'Thua Thien Hue': 'Thừa Thiên Huế',
  'Tien Giang': 'Tiền Giang',
  'Tra Vinh': 'Trà Vinh',
  'Tuyen Quang': 'Tuyên Quang',
  'Vinh Long': 'Vĩnh Long',
  'Vinh Phuc': 'Vĩnh Phúc',
  'Yen Bai': 'Yên Bái'
}

const CAFE_CHAINS = [
  ['Highlands Coffee', /\bhighlands\b/],
  ['Phúc Long', /\bphuc long\b/],
  ['The Coffee House', /\bthe coffee house\b/],
  ['Cộng Cà Phê', /\bcong ca phe\b|\bcong caphe\b/],
  ['Katinat', /\bkatinat\b/],
  ['Starbucks', /\bstarbucks\b/],
  ['Trung Nguyên Legend', /\btrung nguyen\b/],
  ['Cheese Coffee', /\bcheese coffee\b/],
  ['Phê La', /\bphe la\b/],
  ['Passio', /\bpassio\b/],
  ['Guta Cafe', /\bguta\b/],
  ['Aha Cafe', /\baha cafe\b|\baha ca phe\b/],
  ['Milano Coffee', /\bmilano\b/]
]

const FOOD_CHAINS = [
  ['Lotteria', /\blotteria\b/],
  ['Jollibee', /\bjollibee\b/],
  ['KFC', /\bkfc\b/],
  ["McDonald's", /\bmcdonald/],
  ['Burger King', /\bburger king\b/],
  ['Pizza 4P’s', /\bpizza 4p/],
  ['Pizza Hut', /\bpizza hut\b/],
  ["Domino's Pizza", /\bdomino/],
  ['Phở 24', /\bpho 24\b/],
  ['Cơm Tấm Cali', /\bcom tam cali\b/],
  ['Golden Gate', /\bgogi\b|\bkichi\b|\bmanwah\b|\bsumo\b/]
]

function detectChain(name, chains) {
  const folded = normalizeFold(name)
  for (const [label, re] of chains) {
    if (re.test(folded)) return label
  }
  return null
}

function extractPlaceTags(kind, name, openHours, brand) {
  const folded = normalizeFold(name)
  const tags = []
  if (openHours && /24\/7/i.test(openHours)) tags.push('24/7')
  if (kind === 'cafe') {
    if (/\b(roast|roastery|specialty|espresso|arabica|pour|artisan|lab)\b/.test(folded)) {
      tags.push('Specialty')
    }
    if (/\b(matcha|tra|tea)\b/.test(folded)) tags.push('Trà & Matcha')
    if (/\b(work|workspace|study|co-work|cowork|hub|book|sach)\b/.test(folded) || brand) {
      tags.push('Ngồi làm việc')
    }
    if (/\b(garden|vuon|san vuon|rooftop|view|lake|ho|river|beach)\b/.test(folded)) {
      tags.push('Không gian mở')
    }
  } else {
    if (/\b(pho|bun|hu tieu|mi|banh canh|mien)\b/.test(folded)) tags.push('Phở · Bún · Mì')
    if (/\b(com|com tam|ga)\b/.test(folded)) tags.push('Cơm')
    if (/\b(banh mi|xoi|banh cuon)\b/.test(folded)) tags.push('Bánh mì · Ăn sáng')
    if (/\b(lau|nuong|bbq|hotpot|hai san|seafood)\b/.test(folded)) tags.push('Lẩu · Nướng · Hải sản')
    if (/\b(chay|vegan|vegetarian)\b/.test(folded)) tags.push('Đồ chay')
    if (kind === 'fast_food') tags.push('Ăn nhanh')
  }
  return tags
}

function firstCoord(coords) {
  return typeof coords[0] === 'number' ? coords : firstCoord(coords[0])
}

function haversineKm(a, b) {
  const R = 6371
  const r = Math.PI / 180
  const dLat = (b.lat - a.lat) * r
  const dLng = (b.lng - a.lng) * r
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

if (!existsSync(poiPath)) {
  throw new Error(`HOTOSM GeoJSON not found at ${poiPath}`)
}

const geo = JSON.parse(readFileSync(poiPath, 'utf8'))
const stations = JSON.parse(readFileSync(stationsPath, 'utf8')).stations

// Spatial grid index (0.02 deg ~ 2.2 km) for O(1) nearest-station lookup across 23k+ stations
const stationBuckets = new Map()
for (const s of stations) {
  const key = `${Math.round(s.lat * 50)},${Math.round(s.lng * 50)}`
  const arr = stationBuckets.get(key)
  if (arr) arr.push(s)
  else stationBuckets.set(key, [s])
}

const cafes = []
const food = []
const seenCafe = new Set()
const seenFood = new Set()

for (const f of geo.features || []) {
  const p = f.properties || {}
  const amenity = p.amenity
  if (amenity !== 'cafe' && amenity !== 'restaurant' && amenity !== 'fast_food') continue

  const name = (p.name_vi || p.name || p.name_en || '').trim()
  if (!name || isTestRecord(name)) continue

  const coords = firstCoord(f.geometry.coordinates)
  const lng = Number(coords[0].toFixed(6))
  const lat = Number(coords[1].toFixed(6))
  const recordCheck = { country: 'VN', lat, lng }
  if (!inCountryBounds(recordCheck)) continue

  const isCafe = amenity === 'cafe'
  const seen = isCafe ? seenCafe : seenFood
  const dedupKey = `${normalizeFold(name)}:${lat.toFixed(4)},${lng.toFixed(4)}`
  if (seen.has(dedupKey)) continue
  seen.add(dedupKey)

  const province = ADM1_TO_VI[p.adm1_name] || p.adm1_name || null
  const district = p.adm2_name || null
  const streetAddr =
    p.addr_full || [p.addr_housenumber, p.addr_street].filter(Boolean).join(' ') || ''
  const address = [streetAddr, district, province].filter(Boolean).join(', ')
  const brand = detectChain(name, isCafe ? CAFE_CHAINS : FOOD_CHAINS)
  const openHours = p.opening_hours || null
  const tags = extractPlaceTags(amenity, name, openHours, brand)

  let nearStationId = null
  let minKm = Infinity
  const bx = Math.round(lat * 50)
  const by = Math.round(lng * 50)
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const list = stationBuckets.get(`${bx + dx},${by + dy}`)
      if (!list) continue
      for (const s of list) {
        const km = haversineKm({ lat, lng }, s)
        if (km < minKm) {
          minKm = km
          nearStationId = s.id
        }
      }
    }
  }

  const place = {
    id: `osm-${String(p.id || '').replace('/', '-')}`,
    country: 'VN',
    kind: amenity,
    name,
    ...(brand ? { brand } : {}),
    address,
    ...(district ? { district } : {}),
    ...(province ? { province } : {}),
    lat,
    lng,
    ...(openHours ? { openHours } : {}),
    ...(tags.length ? { tags } : {}),
    ...(nearStationId && minKm <= 0.8 ? { nearStationId, nearStationKm: Number(minKm.toFixed(2)) } : {})
  }

  applyPilot(place)
  if (isCafe) cafes.push(place)
  else food.push(place)
}

const sortPlaces = (a, b) => {
  const score = (x) =>
    (x.nearStationId ? 8 : 0) +
    (x.brand ? 4 : 0) +
    (x.openHours ? 2 : 0) +
    (x.tags?.length ? 1 : 0)
  return score(b) - score(a) || a.name.localeCompare(b.name, 'vi')
}

cafes.sort(sortPlaces)
food.sort(sortPlaces)

const outDir = join(here, '..', 'public', 'data')
const updatedAt = new Date().toISOString()

writeFileSync(join(outDir, 'cafes.json'), JSON.stringify({ updatedAt, places: cafes }))
writeFileSync(join(outDir, 'food.json'), JSON.stringify({ updatedAt, places: food }))

console.log('cafes:', cafes.length, 'near stations (<=800m):', cafes.filter((c) => c.nearStationId).length)
console.log('food:', food.length, 'near stations (<=800m):', food.filter((c) => c.nearStationId).length)

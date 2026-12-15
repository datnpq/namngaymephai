import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { isTestRecord, normalizeFold, readRawJson } from '../lib/normalize.mjs'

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

function haversineM(a, b) {
  const R = 6371000
  const r = Math.PI / 180
  const dLat = (b.lat - a.lat) * r
  const dLng = (b.lng - a.lng) * r
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

function detectOsmBrand(rawName) {
  const folded = normalizeFold(rawName)
  if (/vinfast|v-green|vgreen/.test(folded)) return 'VinFast'
  if (/charge\+/.test(folded)) return 'Charge+'
  if (/pv\s*power/.test(folded)) return 'PV Power'
  if (/ev\s*one/.test(folded)) return 'EV-One'
  if (/evercharge/.test(folded)) return 'EverCharge'
  if (/solarev/.test(folded)) return 'SolarEV'
  return 'Khác'
}

function formatOsmStationName(rawName, brand, district, street, province) {
  const clean = rawName.trim()
  const folded = normalizeFold(clean)
  const generic =
    folded === 'vinfast' ||
    folded === 'tram sac vinfast' ||
    folded === 'tram sac dien vinfast' ||
    folded === 'vinfast (xe may dien)' ||
    folded === 'charge+' ||
    folded === 'pv power' ||
    folded === 'car charging station'

  if (!generic) return clean
  const loc = street || district || province
  if (folded.includes('xe may dien')) {
    return loc ? `Trạm sạc VinFast (Xe máy điện) — ${loc}` : 'Trạm sạc VinFast (Xe máy điện)'
  }
  const prefix =
    brand === 'Khác' ? 'Trạm sạc công cộng' : `Trạm sạc ${brand}`
  return loc ? `${prefix} — ${loc}` : prefix
}

// OpenStreetMap Vietnam EV stations (VinFast, Charge+, PV Power, và các trạm cộng đồng khác)
// Tự động khử trùng lặp trong 80m so với các hãng đã có dữ liệu trực tiếp và trong 60m cùng hãng.
export function loadOsmVietnam(rawDir, existingStations = []) {
  if (!existsSync(join(rawDir, 'osm-stations-vn.json'))) return []
  const raw = readRawJson(rawDir, 'osm-stations-vn.json')
  const kept = []

  for (const item of raw.stations || []) {
    if (!item.name || !item.lat || !item.lng || isTestRecord(item.name)) continue
    const brand = detectOsmBrand(item.name)
    // Bỏ qua các điểm OSM của 3 hãng đã có dữ liệu chính thức chi tiết trụ
    if (brand === 'EV-One' || brand === 'EverCharge' || brand === 'SolarEV') continue

    // Tránh trùng tọa độ với các trạm chính thức đã nạp
    if (existingStations.some((s) => haversineM(s, item) < 80)) continue

    // Khử trùng lặp nhiều node cùng một bãi sạc (trong bán kính 60m)
    if (kept.some((k) => k.brand === brand && haversineM(k, item) < 60)) continue

    const province = ADM1_TO_VI[item.adm1] || item.adm1 || null
    const street = item.addrFull || item.addrStreet || null
    const address = [street, item.adm2, province].filter(Boolean).join(', ')
    const name = formatOsmStationName(item.name, brand, item.adm2, street, province)

    kept.push({
      id: `osm-${String(item.id).replace('/', '-')}`,
      country: 'VN',
      code: null,
      brand,
      owner: brand === 'Khác' ? 'Cộng đồng OSM' : brand,
      name,
      address,
      province,
      type: 'Chưa rõ',
      mapAddress: item.openingHours ? `Giờ mở: ${item.openingHours}` : address,
      status: 'Chưa rõ',
      lat: item.lat,
      lng: item.lng,
      chargers: null,
      phone: null,
      image: null,
      updatedAt: raw.extractedAt || null,
      pillars: []
    })
  }

  return kept
}

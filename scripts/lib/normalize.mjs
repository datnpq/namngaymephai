import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const COUNTRY_BOUNDS = {
  VN: { latMin: 8, latMax: 24, lngMin: 102, lngMax: 110 },
  TH: { latMin: 5.5, latMax: 20.5, lngMin: 97.3, lngMax: 105.7 },
  LA: { latMin: 13.8, latMax: 22.6, lngMin: 100.0, lngMax: 107.7 },
  KH: { latMin: 10.3, latMax: 14.7, lngMin: 102.3, lngMax: 107.7 },
  MY: { latMin: 0.8, latMax: 7.4, lngMin: 99.6, lngMax: 119.3 },
  SG: { latMin: 1.15, latMax: 1.48, lngMin: 103.6, lngMax: 104.1 },
  ID: { latMin: -11.1, latMax: 6.1, lngMin: 95.0, lngMax: 141.1 }
}

export const readRawJson = (rawDir, filename) =>
  JSON.parse(readFileSync(join(rawDir, filename), 'utf8'))

const TEST_PATTERN = /test|demo|dummy|sample|fake|thử nghiệm|thu nghiem/i
export const isTestRecord = (...fields) => TEST_PATTERN.test(fields.filter(Boolean).join(' '))

export const PILLAR_STATUS = {
  Available: 'available',
  Unavailable: 'unavailable',
  // Trụ hoạt động vẫn có thể đang có người dùng.
  active: 'unknown',
  inactive: 'unavailable',
  suspended: 'unavailable'
}

export const CONNECTOR_STATUS = {
  Available: 'available',
  Charging: 'charging',
  Preparing: 'preparing',
  Finishing: 'finishing',
  Faulted: 'faulted',
  Unavailable: 'unavailable'
}

export const parsePowerKw = (value) => {
  if (typeof value === 'number') return value
  const m = String(value ?? '').match(/\d+(\.\d+)?/)
  return m ? Number(m[0]) : null
}

export const normalizeFold = (value) =>
  String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')

export const inCountryBounds = (record) => {
  const box = COUNTRY_BOUNDS[record.country]
  if (!box) return false
  return (
    record.lat >= box.latMin &&
    record.lat <= box.latMax &&
    record.lng >= box.lngMin &&
    record.lng <= box.lngMax
  )
}

const VN_PROVINCE_MATCHERS = [
  ['TP. Hồ Chí Minh', /\b(ho chi minh|tp\.?\s*hcm|sai gon|thu duc|binh chanh|nha be|cu chi|can gio)\b/],
  ['Hà Nội', /\b(ha noi|ha dong|me linh|gia lam|dong anh|soc son)\b/],
  ['Đà Nẵng', /\b(da nang)\b/],
  ['Hải Phòng', /\b(hai phong)\b/],
  ['Cần Thơ', /\b(can tho)\b/],
  ['Thừa Thiên Huế', /\b(thua thien hue|tp\.?\s*hue|phu bai)\b/],
  ['Bà Rịa - Vũng Tàu', /\b(ba ria|vung tau|long hai|phu my)\b/],
  ['Bình Dương', /\b(binh duong|tan uyen|di an|thuan an|thu dau mot|ben cat)\b/],
  ['Bình Phước', /\b(binh phuoc|dong xoai)\b/],
  ['Đồng Nai', /\b(dong nai|bien hoa|long thanh|nhon trach)\b/],
  ['Khánh Hòa', /\b(khanh hoa|nha trang|cam ranh)\b/],
  ['Quảng Nam', /\b(quang nam|hoi an|nui thanh|tam ky)\b/],
  ['Quảng Ninh', /\b(quang ninh|ha long|dong trieu|mong cai|cam pha|uong bi)\b/],
  ['Lào Cai', /\b(lao cai|sapa|sa pa)\b/],
  ['An Giang', /\b(an giang|long xuyen|chau doc)\b/],
  ['Bạc Liêu', /\b(bac lieu)\b/],
  ['Bắc Giang', /\b(bac giang)\b/],
  ['Bắc Ninh', /\b(bac ninh)\b/],
  ['Bình Thuận', /\b(binh thuan|phan thiet|ma lam|mui ne)\b/],
  ['Cà Mau', /\b(ca mau)\b/],
  ['Cao Bằng', /\b(cao bang)\b/],
  ['Đắk Lắk', /\b(dak lak|buon ma thuot)\b/],
  ['Đắk Nông', /\b(dak nong|gia nghia)\b/],
  ['Đồng Tháp', /\b(dong thap|cao lanh|sa dec)\b/],
  ['Hà Nam', /\b(ha nam|phu ly)\b/],
  ['Hà Tĩnh', /\b(ha tinh)\b/],
  ['Hải Dương', /\b(hai duong)\b/],
  ['Kiên Giang', /\b(kien giang|phu quoc|rach gia)\b/],
  ['Lâm Đồng', /\b(lam dong|da lat|bao loc)\b/],
  ['Nam Định', /\b(nam dinh)\b/],
  ['Nghệ An', /\b(nghe an|tp\.?\s*vinh)\b/],
  ['Ninh Thuận', /\b(ninh thuan|phan rang|nonh phuc|ninh phuc|phuoc thuan)\b/],
  ['Phú Thọ', /\b(phu tho|viet tri)\b/],
  ['Phú Yên', /\b(phu yen|tuy hoa)\b/],
  ['Quảng Bình', /\b(quang binh|dong hoi)\b/],
  ['Quảng Ngãi', /\b(quang ngai)\b/],
  ['Quảng Trị', /\b(quang tri|dong ha)\b/],
  ['Sóc Trăng', /\b(soc trang)\b/],
  ['Tây Ninh', /\b(tay ninh)\b/],
  ['Thái Bình', /\b(thai binh)\b/],
  ['Thái Nguyên', /\b(thai nguyen)\b/],
  ['Thanh Hóa', /\b(thanh hoa)\b/],
  ['Tiền Giang', /\b(tien giang|my tho)\b/],
  ['Trà Vinh', /\b(tra vinh)\b/],
  ['Vĩnh Long', /\b(vinh long)\b/],
  ['Vĩnh Phúc', /\b(vinh phuc|vinh yen)\b/]
]

export function extractProvince(country, ...candidates) {
  if (country !== 'VN') {
    return candidates.find((c) => c && String(c).trim())?.trim() ?? null
  }
  for (const rawCandidate of candidates) {
    if (!rawCandidate) continue
    const normalized = normalizeFold(rawCandidate)
    for (const [label, pattern] of VN_PROVINCE_MATCHERS) {
      if (pattern.test(normalized)) return label
    }
  }
  return null
}

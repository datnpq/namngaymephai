import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { isTestRecord, normalizeFold, readRawJson } from '../lib/normalize.mjs'

const NON_EV_NOISE = /\b(tba\s*220kv|tram tba|cnd cao the|nhiet dien)\b/i

function availabilityStatus(status) {
  if (status === 'offline') return 'Tạm dừng'
  return status === 'available' || status === 'busy' ? 'Đang hoạt động' : 'Chưa rõ'
}

function normalizeProvinceName(name) {
  if (!name) return null
  const s = String(name).trim()
  if (s === 'Thành phố Hồ Chí Minh') return 'TP. Hồ Chí Minh'
  if (s.startsWith('Thành phố ')) return s.replace(/^Thành phố\s+/, '')
  if (s.startsWith('Tỉnh ')) return s.replace(/^Tỉnh\s+/, '')
  return s
}

function normalizeDiLabBrand(rawBrand, rawName) {
  const b = (rawBrand || '').trim()
  const folded = normalizeFold(`${b} ${rawName || ''}`)
  if (/vinfast|vietfast|vingroup|v-green/.test(folded)) return 'VinFast'
  if (/ev\s*one|evone/.test(folded)) return 'EV-One'
  if (/evercharge/.test(folded)) return 'EverCharge'
  if (/solarev/.test(folded)) return 'SolarEV'
  if (/fast\+/.test(folded)) return 'Fast+'
  if (/charge\+/.test(folded)) return 'Charge+'
  if (/pv\s*power/.test(folded)) return 'PV Power'
  if (/bit\s*charge/.test(folded)) return 'Bit Charge'
  if (/ev\s*pay/.test(folded)) return 'EV Pay'
  if (/evia/.test(folded)) return 'EVIA'
  if (/omoda/.test(folded)) return 'Omoda & Jaecoo'
  return 'Khác'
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

export function loadDiLab(rawDir, existingStations = []) {
  const filePath = join(rawDir, 'dilab-charging.json')
  if (!existsSync(filePath)) return []
  const raw = readRawJson(rawDir, 'dilab-charging.json')

  // Spatial bucket (0.01 deg ~ 1.1 km) for O(1) dedup against existing stations
  const buckets = new Map()
  for (const s of existingStations) {
    const key = `${Math.round(s.lat * 100)},${Math.round(s.lng * 100)}`
    const arr = buckets.get(key)
    if (arr) arr.push(s)
    else buckets.set(key, [s])
  }

  const nearExisting = (item) => {
    const bx = Math.round(item.lat * 100)
    const by = Math.round(item.lng * 100)
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const list = buckets.get(`${bx + dx},${by + dy}`)
        if (!list) continue
        if (list.some((s) => haversineM(s, item) < 80)) return true
      }
    }
    return false
  }

  // Trạm có ghim nằm khác tỉnh với cả tên, địa chỉ và nhãn tỉnh, hoặc ghim mặc định dùng chung cho hàng chục trạm
  // (đối chiếu 29/12/2026). Chỉ áp dụng khi tọa độ còn y nguyên, nên DiLab sửa ghim là tự hết.
  const wrongPins = existsSync(join(rawDir, 'dilab-wrong-pins.json')) ? readRawJson(rawDir, 'dilab-wrong-pins.json') : {}

  const stations = []
  for (const item of raw.items || []) {
    if (!item.lat || !item.lng || !item.name) continue
    if (isTestRecord(item.name, item.address)) continue
    if (NON_EV_NOISE.test(normalizeFold(item.name))) continue

    const brand = normalizeDiLabBrand(item.brand, item.name)
    // Tránh trùng lặp các hãng đã lấy dữ liệu trụ trực tiếp (EverCharge, SolarEV, EV-One)
    if (brand === 'EV-One' || brand === 'EverCharge' || brand === 'SolarEV') {
      if (nearExisting(item)) continue
    }
    // Bỏ qua các điểm OSM chung chung không tên riêng và không địa chỉ
    if (item.source === 'osm' && brand === 'Khác' && !item.address && /^trạm sạc$/i.test(item.name.trim())) {
      continue
    }

    const province = normalizeProvinceName(item.province_name)
    const cleanName = item.name.replace(/^Trạm sạc\s+Trạm sạc\s+/i, 'Trạm sạc ').trim()
    const status = availabilityStatus(item.status)
    const availability =
      item.status === 'available'
        ? 'available'
        : item.status === 'busy'
          ? 'busy'
          : item.status === 'offline'
            ? 'offline'
            : undefined

    const pillars = (item.sockets || []).map((sock, idx) => ({
      name: sock.label || `Cổng ${idx + 1}`,
      vendor: null,
      model: null,
      power: sock.power_kw ?? null,
      current: ['AC', 'DC'].includes(sock.current) ? sock.current : null,
      status: availability === 'available' ? 'available' : availability === 'busy' ? 'busy' : 'unknown',
      connectors: []
    }))

    const base = {
      id: `dl-${item.id}`,
      country: 'VN',
      brand,
      owner: item.operator || brand,
      name: cleanName,
      address: item.address || province || '',
      ...(province ? { province } : {}),
      type: item.access === 'private' ? 'Cá nhân' : item.access === 'public' ? 'Công cộng' : 'Chưa rõ',
      ...(item.opening_hours ? { mapAddress: `Giờ mở: ${item.opening_hours}` } : {}),
      status,
      ...(availability ? { availability } : {}),
      ...(item.vehicle ? { vehicle: item.vehicle } : {}),
      ...(item.max_power_kw ? { maxPowerKw: item.max_power_kw } : {}),
      ...(item.power_label ? { powerLabel: item.power_label } : {}),
      ...(item.is_24h ? { is24h: true } : {}),
      ...(item.parking_fee !== null && item.parking_fee !== undefined
        ? { parkingFee: item.parking_fee }
        : {}),
      ...(item.hotline ? { phone: item.hotline } : {}),
      lat: Number(item.lat.toFixed(6)),
      lng: Number(item.lng.toFixed(6)),
      chargers: item.sockets?.length && item.sockets.every((s) => s.count > 0)
        ? item.sockets.reduce((sum, s) => sum + s.count, 0)
        : null,
      ...(pillars.length > 0 ? { pillars } : {})
    }
    if (wrongPins[base.id] === `${base.lat},${base.lng}`) {
      Object.assign(base, { pinSuspect: true, access: 'unverified',
        accessNote: 'Ghim trên bản đồ có thể sai vị trí. Hãy tìm theo địa chỉ và gọi trước khi đi.' })
    }
    if (brand === 'Omoda & Jaecoo') {
      Object.assign(base, { venueBrand: brand, brand: 'Khác', owner: 'Chưa rõ', type: 'Chưa rõ' })
    }
    stations.push(base)
  }

  return stations
}

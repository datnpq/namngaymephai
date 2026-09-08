// Build public/data/stations.json from raw source snapshots in scripts/raw/.
// Usage: node scripts/build-stations.mjs
//
// Raw snapshots:
//   solarev.json    — mảng SOLAREV_STATIONS nhúng trong trang solarev.vn (không có chi tiết trụ)
//   evercharge.json — GET https://api.evercharge.vn/admin/depots/search?page=0&size=9999
//   evone.json      — POST https://controller-evone.nexlab.tech/v1/graphql (query getStationList)

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const raw = (name) => JSON.parse(readFileSync(join(here, 'raw', name), 'utf8'))

const TEST_PATTERN = /test|demo|dummy|sample|fake|thử nghiệm|thu nghiem/i
const isTestRecord = (...fields) => TEST_PATTERN.test(fields.filter(Boolean).join(' '))

// ---- chuẩn hóa trạng thái trụ / cổng sạc về một bộ khóa chung ----
const PILLAR_STATUS = {
  Available: 'available',
  Unavailable: 'unavailable',
  active: 'available',
  inactive: 'unavailable',
  suspended: 'unavailable'
}
const CONNECTOR_STATUS = {
  Available: 'available',
  Charging: 'charging',
  Preparing: 'preparing',
  Finishing: 'finishing',
  Faulted: 'faulted',
  Unavailable: 'unavailable'
}

const parsePowerKw = (value) => {
  if (typeof value === 'number') return value
  const m = String(value ?? '').match(/\d+(\.\d+)?/)
  return m ? Number(m[0]) : null
}

const inVietnam = (s) => s.lat >= 8 && s.lat <= 24 && s.lng >= 102 && s.lng <= 110

// ---- SolarEV: dữ liệu nhúng, chỉ có số lượng điểm sạc ----
const solarev = raw('solarev.json')
  .filter((s) => !isTestRecord(s.name, s.address))
  .map((s) => ({
    id: `sev-${s.id}`,
    brand: 'SolarEV',
    owner: s.owner,
    name: s.name,
    address: s.address,
    type: s.type,
    mapAddress: s.mapAddress,
    status: s.status,
    lat: s.lat,
    lng: s.lng,
    chargers: s.chargers,
    pillars: []
  }))

// ---- EverCharge: depot -> trụ (station_responses) -> cổng (connector_responses) ----
const evercharge = raw('evercharge.json')
  .data.filter((d) => !d.is_deleted && d.latitude && d.longitude)
  .filter((d) => !isTestRecord(d.depot_name, d.address))
  .map((d) => {
    const units = (d.station_responses || []).filter((u) => !u.is_deleted)
    const isPublic = units.length === 0 || units.some((u) => u.charge_type === 'PUBLIC_CHARGE')
    const pillars = units.map((u) => ({
      name: u.name || u.serial_number || u.identifier,
      vendor: u.vendor || null,
      model: u.model || null,
      power: parsePowerKw(u.model_power),
      current: u.type === 'DC' || u.type === 'AC' ? u.type : null,
      status: PILLAR_STATUS[u.status] ?? 'unknown',
      connectors: (u.connector_responses || []).map((c) => ({
        id: c.connector_id,
        status: CONNECTOR_STATUS[c.status] ?? 'unknown'
      }))
    }))
    return {
      id: `evc-${d.id}`,
      brand: 'EverCharge',
      owner: 'EverCharge',
      name: d.depot_name,
      address: d.address || '',
      type: isPublic ? 'Công cộng' : 'Cá nhân',
      mapAddress: d.address || '',
      status: d.is_active ? 'Đang hoạt động' : 'Tạm dừng',
      lat: d.latitude,
      lng: d.longitude,
      chargers: Math.max(pillars.length, 1),
      pillars
    }
  })

// ---- EV-One: chargingPillars có loại dòng điện + công suất + trạng thái ----
const evone = raw('evone.json')
  .data.stations.filter((s) => s.latitude && s.longitude)
  .filter((s) => !isTestRecord(s.name, s.code))
  .map((s) => {
    const a = (s.addresses || [])[0] || {}
    const address = [a.address, a.wardName, a.districtName, a.provinceName]
      .filter(Boolean)
      .join(', ')
    const pillars = (s.chargingPillars || []).map((p) => ({
      name: p.name || null,
      vendor: null,
      model: null,
      power: parsePowerKw(p.chargingCapacity),
      current: p.chargingType === 'DC' || p.chargingType === 'AC' ? p.chargingType : null,
      status: PILLAR_STATUS[p.status] ?? 'unknown',
      connectors: []
    }))
    return {
      id: `evo-${s.code}`,
      brand: 'EV-One',
      owner: 'EV-One',
      name: s.name,
      address,
      type: 'Công cộng',
      mapAddress: address,
      status: s.status === 'active' ? 'Đang hoạt động' : 'Tạm dừng',
      lat: s.latitude,
      lng: s.longitude,
      chargers: Math.max(pillars.length, 1),
      pillars
    }
  })

const stations = [...solarev, ...evercharge, ...evone]

const ids = new Set(stations.map((s) => s.id))
if (ids.size !== stations.length) throw new Error('duplicate station ids')
const invalid = stations.filter((s) => !inVietnam(s) || !s.name)
if (invalid.length) throw new Error(`invalid records: ${invalid.map((s) => s.id).join(', ')}`)

const output = {
  updatedAt: new Date().toISOString(),
  stations
}

writeFileSync(join(here, '..', 'public', 'data', 'stations.json'), JSON.stringify(output, null, 2))

const byBrand = Object.fromEntries(
  [...new Set(stations.map((s) => s.brand))].map((b) => [
    b,
    stations.filter((s) => s.brand === b).length
  ])
)
console.log('stations:', stations.length, byBrand)
console.log('pillars:', stations.reduce((a, s) => a + s.pillars.length, 0))
console.log(
  'available pillars:',
  stations.reduce((a, s) => a + s.pillars.filter((p) => p.status === 'available').length, 0)
)

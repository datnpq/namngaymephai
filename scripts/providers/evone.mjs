import {
  PILLAR_STATUS,
  extractProvince,
  isTestRecord,
  parsePowerKw,
  readRawJson
} from '../lib/normalize.mjs'

// EV-One: chargingPillars có loại dòng điện + công suất + trạng thái
export function loadEvOne(rawDir) {
  return readRawJson(rawDir, 'evone.json')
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
        connectorType: null,
        errorCode: null,
        status: PILLAR_STATUS[p.status] ?? 'unknown',
        connectors: []
      }))
      return {
        id: `evo-${s.code}`,
        country: 'VN',
        code: s.code || null,
        brand: 'EV-One',
        owner: 'EV-One',
        name: s.name,
        address,
        province: extractProvince('VN', a.provinceName, address, s.name),
        type: 'Công cộng',
        mapAddress: address,
        status: s.status === 'active' ? 'Đang hoạt động' : 'Tạm dừng',
        lat: s.latitude,
        lng: s.longitude,
        chargers: pillars.length || null,
        phone: null,
        image: null,
        updatedAt: null,
        pillars
      }
    })
}

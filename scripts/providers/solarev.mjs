import { extractProvince, isTestRecord, readRawJson } from '../lib/normalize.mjs'

// SolarEV: dữ liệu nhúng trong trang solarev.vn, chỉ có số lượng điểm sạc
export function loadSolarEv(rawDir) {
  return readRawJson(rawDir, 'solarev.json')
    .filter((s) => !isTestRecord(s.name, s.address))
    .map((s) => ({
      id: `sev-${s.id}`,
      country: 'VN',
      code: null,
      brand: 'SolarEV',
      owner: s.owner || 'SolarEV',
      name: s.name,
      address: s.address || '',
      province: extractProvince('VN', s.address, s.mapAddress, s.name),
      type: s.type,
      mapAddress: s.mapAddress || '',
      status: s.status,
      lat: s.lat,
      lng: s.lng,
      chargers: s.chargers,
      phone: null,
      image: null,
      updatedAt: null,
      pillars: []
    }))
}

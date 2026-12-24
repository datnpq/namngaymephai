import {
  CONNECTOR_STATUS,
  PILLAR_STATUS,
  extractProvince,
  isTestRecord,
  parsePowerKw,
  readRawJson
} from '../lib/normalize.mjs'

const BUSY_CONNECTOR_STATUSES = new Set(['charging', 'preparing', 'finishing'])

function resolvePillarStatus(unitStatus, errorCode, connectors) {
  const base = PILLAR_STATUS[unitStatus] ?? 'unknown'
  if (base !== 'available') return base
  if (errorCode && errorCode !== 'NoError') return 'faulted'
  if (connectors.length === 0) return 'available'
  if (connectors.some((c) => c.status === 'available')) return 'available'
  if (connectors.some((c) => BUSY_CONNECTOR_STATUSES.has(c.status))) return 'busy'
  if (connectors.some((c) => c.status === 'faulted')) return 'faulted'
  return 'unavailable'
}

// Tọa độ hãng ghi sai và không có nguồn nào để sửa cho đúng: thà không hiện còn hơn chỉ sai đường.
// 3731: địa chỉ Mạo Khê (Quảng Ninh) nhưng ghim ở Hà Nội.
const WRONG_LOCATION = new Set([3731])

// Hai bản ghi của cùng một trạm (cùng địa chỉ, tọa độ, chủ trạm); bản cũ đã dừng và không có trụ.
export const MERGED_DEPOTS = { 'evc-3729': 'evc-3784' }

// EverCharge: depot -> trụ (station_responses) -> cổng (connector_responses)
export function loadEverCharge(rawDir) {
  return readRawJson(rawDir, 'evercharge.json')
    .data.filter((d) => !d.is_deleted && d.latitude && d.longitude)
    .filter((d) => !WRONG_LOCATION.has(d.id) && !MERGED_DEPOTS[`evc-${d.id}`])
    .filter((d) => !isTestRecord(d.depot_name, d.address))
    .map((d) => {
      const units = (d.station_responses || []).filter((u) => !u.is_deleted)
      const isPublic = units.length === 0 || units.some((u) => u.charge_type === 'PUBLIC_CHARGE')
      const pillars = units.map((u) => {
        const connectors = (u.connector_responses || []).map((c) => ({
          id: c.connector_id,
          status: CONNECTOR_STATUS[c.status] ?? 'unknown'
        }))
        const errorCode = u.error_code && u.error_code !== 'NoError' ? u.error_code : null
        return {
          name: u.name || u.serial_number || u.identifier,
          vendor: u.vendor || null,
          model: u.model || null,
          power: parsePowerKw(u.model_power),
          current: u.type === 'DC' || u.type === 'AC' ? u.type : null,
          connectorType: u.connector_type || null,
          errorCode,
          status: resolvePillarStatus(u.status, u.error_code, connectors),
          connectors
        }
      })
      const totalConnectors = pillars.reduce((sum, p) => sum + p.connectors.length, 0)
      const partnerName = d.partner_response?.short_name || d.partner_response?.name || 'EverCharge'
      return {
        id: `evc-${d.id}`,
        country: 'VN',
        code: d.depot_code || null,
        brand: 'EverCharge',
        owner: partnerName,
        name: d.depot_name,
        address: d.address || '',
        province: extractProvince('VN', d.province, d.address, d.depot_name),
        type: isPublic ? 'Công cộng' : 'Cá nhân',
        mapAddress: d.address || '',
        status: d.is_active ? 'Đang hoạt động' : 'Tạm dừng',
        lat: d.latitude,
        lng: d.longitude,
        chargers: totalConnectors || pillars.length || null,
        phone: d.partner_response?.phone_number || null,
        image: d.image_url || null,
        updatedAt: d.last_updated_timestamp || null,
        pillars
      }
    })
}

import { createHash } from 'node:crypto'
import { inCountryBounds, normalizeFold, readRawJson } from '../lib/normalize.mjs'
import { powerSpecs } from './rv.mjs'

const brands = new Map(Object.entries({
  'Tiền mặt': 'Khác', 'EV One': 'EV-One', 'Solar EV': 'SolarEV', 'EBoost Ôtô': 'EBOOST',
  'B Hub': 'Bit Charge', ScPay: 'SCPAY', 'TMT Egreen': 'TMT-EGREEN', 'Etek Charge': 'ETEK Charge',
  'Esky Charge': 'ESKY Charge', 'Evia HCX': 'EVIA', 'Futa EV': 'FUTA EV'
}))
const fold = text => normalizeFold(text).replace(/[^a-z0-9]/g, '')
const key = (s, x = 0, y = 0) => [Math.floor(s.lat * 100) + x, Math.floor(s.lng * 100) + y].join(',')
const distance = (s, lat, lng) => Math.hypot((s.lat - lat) * 111200,
  (s.lng - lng) * 111200 * Math.cos(lat * Math.PI / 180))

// Số cổng không phải số trụ. GB/T không tự xác định AC hay DC.
export function portSummary(ports) {
  let kind
  return ports.split('+').map(part => {
    const [, type, count, power] = /^(?:(AC|DC|GBT):)?(\d+)\*(\d+)$/.exec(part)
    if (type) kind = type
    return (kind === 'GBT' ? 'GB/T' : kind) + ' ' + count + ' × ' + power + ' kW'
  }).join(' · ')
}

export function mergeTramEv(stations, { rows, url, observedOn }) {
  const result = [...stations]
  const grid = new Map()
  function index(s) {
    const k = key(s)
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k).push(s)
  }
  result.forEach(index)
  for (const [name, lat, lng, network, province, ports, targetId] of rows) {
    const brand = brands.get(network) ?? network
    const specs = powerSpecs(ports)
    if (!specs || !fold(name) || !province || !brand || !inCountryBounds({ country: 'VN', lat, lng })) {
      throw Error('Sai dữ liệu Trạm EV: ' + name)
    }
    const nearby = []
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) {
      for (const s of grid.get(key({lat, lng}, x, y)) ?? []) {
        const d = distance(s, lat, lng)
        if (d < 1000) nearby.push({ s, d })
      }
    }
    const sameName = s => fold(name) === fold(s.name)
    const matches = nearby.filter(({s, d}) => d <= 30 && brand !== 'Khác' && s.brand === brand && sameName(s))
    if (targetId && (matches.length !== 1 || matches[0].s.id !== targetId)) continue
    if (matches.length === 1) {
      const { s } = matches[0]
      if (s.vehicle === 'bike' || s.pillars?.length || s.specsUrl || s.tramEvPorts ||
          (s.maxPowerKw && s.maxPowerKw !== specs.maxPowerKw) ||
          (s.current && s.current !== specs.current) ||
          (s.acPowerKw && s.acPowerKw !== specs.acPowerKw)) continue
      if (!s.maxPowerKw && !s.powerLabel) Object.assign(s, specs)
      s.tramEvPorts = portSummary(ports)
      s.tramEvUrl = url
      continue
    }
    // Gần nhau chỉ đủ để bỏ qua, không đủ để ghép thông số.
    if (nearby.some(({s, d}) => sameName(s) || (d < 45 && (s.brand !== 'VinFast' || brand === 'Khác')) || (d < 250 &&
        (s.brand === brand || s.brand === 'Khác' || brand === 'Khác' ||
        (network === 'E Charge VN' && s.brand === 'EV Power'))))) continue
    const identity = [brand, fold(name), lat, lng].join('|')
    const id = 'tev-' + createHash('sha256').update(identity).digest('hex').slice(0, 14)
    const venueBrand = /\bcũ\)/i.test(name) ? undefined
      : /Omoda & Jaecoo|^O&J /i.test(name) ? 'Omoda & Jaecoo'
      : /^Lynk & Co/i.test(name) ? 'Lynk & Co'
      : /\b(Ford|BYD|Volvo|Geely|Wuling|Dongfeng|Omoda|Jaecoo|Bestune|Audi|MG)\b/i.exec(name)?.[1]
    const internal = /nội khu/i.test(name)
    const site = {
      id, name, brand, country: 'VN', province, lat, lng, address: province, mapAddress: name + ', ' + province,
      owner: 'Chưa rõ', type: 'Chưa rõ', status: 'Chưa rõ', vehicle: 'car', chargers: null,
      ...(venueBrand && { venueBrand }), ...specs, tramEvPorts: portSummary(ports),
      source: url, sourceLabel: 'Trạm EV', observedOn, access: internal ? 'internal' : 'unverified',
      accessNote: internal ? 'Trạm nội khu. Hỏi điểm đặt trước khi đến.' : 'Chưa xác minh quyền vào sạc và giờ mở cửa.'
    }
    result.push(site)
    index(site)
  }
  return result
}

export function addTramEv(rawDir, stations) {
  return mergeTramEv(stations, readRawJson(rawDir, 'tramev.json'))
}

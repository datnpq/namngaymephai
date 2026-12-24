import { normalizeFold, readRawJson } from '../lib/normalize.mjs'

const SOURCES = ['tmt-2', 'hm-2', 'futa-2', 'scpay-sites', 'nvcharge-sites', 'pvpower-sites', 'fascha-sites']
const FILLABLE = ['address', 'chargers', 'maxPowerKw', 'current']

const fold = value => normalizeFold(value).replace(/[^a-z0-9]/g, '')
const distance = (a, b) =>
  Math.hypot((a.lat - b.lat) * 111200, (a.lng - b.lng) * 111200 * Math.cos(a.lat * Math.PI / 180))

// Địa chỉ chỉ ghi phường hoặc tỉnh ("Hà Nội") dùng chung cho nhiều trạm, không đủ để coi là trùng.
const sameAddress = (a, b) => /\d/.test(a.address) && fold(a.address) === fold(b.address)

function isSameStation(row, station) {
  if (row.brand !== station.brand) return false
  const meters = distance(row, station)
  return meters <= 150 || (meters <= 2000 && sameAddress(row, station))
}

function fillEmpty(station, row, url) {
  const filled = { ...station }
  for (const key of FILLABLE) {
    const empty = filled[key] == null || filled[key] === '' ||
      (key === 'address' && fold(filled.address) === fold(filled.province))
    if (!empty || row[key] == null) continue
    filled[key] = row[key]
    if (key === 'address') filled.addressUrl = url
    if (key === 'maxPowerKw') filled.specsUrl ??= url
  }
  return filled
}

// Dòng có tọa độ là trạm trong danh sách của hãng. Dòng không tọa độ chỉ bổ sung cho mã đã đối chiếu tay.
export function mergeOfficial(existing, { label, url, observedOn, items }) {
  const byId = new Map(existing.map(s => [s.id, s]))
  const located = items.filter(row => row.lat !== undefined)

  // Ghép một-một, gần nhất trước: hai trạm cùng hãng sát nhau trong danh sách gốc vẫn là hai trạm.
  const pairs = located
    .flatMap(row => existing.filter(s => isSameStation(row, s)).map(s => ({ row, id: s.id, meters: distance(row, s) })))
    .sort((a, b) => a.meters - b.meters)
  const matches = new Map()
  const taken = new Set()
  for (const { row, id } of pairs) {
    if (matches.has(row) || taken.has(id)) continue
    matches.set(row, id)
    taken.add(id)
  }

  for (const row of items) {
    if (!row.id || !row.brand) throw new Error('Thiếu mã hoặc hãng: ' + label)
    const targetId = row.lat === undefined ? row.id : matches.get(row)
    if (targetId) {
      const station = byId.get(targetId)
      if (station?.brand !== row.brand) throw new Error('Cần đối chiếu lại ' + targetId)
      byId.set(targetId, fillEmpty(station, row, url))
      continue
    }
    if (byId.has(row.id) || !row.name || !row.address || !Number.isFinite(row.lat) || !Number.isFinite(row.lng)) {
      throw new Error('Kiểm tra trạm ' + row.id)
    }
    byId.set(row.id, {
      country: 'VN', vehicle: 'car', chargers: null, status: 'Chưa rõ', type: 'Chưa rõ', owner: 'Chưa rõ',
      ...row, source: url, sourceLabel: label, observedOn
    })
  }
  return [...byId.values()]
}

export function addOfficialB(rawDir, existing) {
  return SOURCES.reduce((stations, key) => mergeOfficial(stations, readRawJson(rawDir, key + '.json')), existing)
}

// Danh sách trạm do chính nhà mạng công bố trên web: Bit Charge, Charge+, EVPay, SCPAY, NVCharge.
// Trạm đã có thì giữ nguyên ID, tên, tọa độ; chỉ điền chỗ còn trống.
import { inCountryBounds, normalizeFold, readRawJson } from '../lib/normalize.mjs'
import { powerSpecs } from './rv.mjs'

const NEAR_M = 150
// Cùng địa chỉ mà ghim cách xa hơn mức này thì coi là trùng địa chỉ ngẫu nhiên.
const SAME_ADDRESS_M = 3000
const ACCESS_NOTE = 'Chưa xác minh quyền vào sạc. Liên hệ điểm đặt trước khi đến.'

const distance = (a, b) => Math.hypot((a.lat - b.lat) * 111200,
  (a.lng - b.lng) * 111200 * Math.cos(a.lat * Math.PI / 180))

const FILLER = /\b(so|duong|pho|phuong|quan|huyen|thanh pho|thi xa|thi tran|tinh|viet nam|tp|tx|tt|p|q|d)\b/g
/** Khóa so địa chỉ. Trả về null nếu phần đầu không có số nhà, tòa, km… */
export function addressKey(address) {
  const [head] = String(address ?? '').split(',')
  if (!/\d/.test(head)) return null
  return normalizeFold(address).replace(/[^a-z0-9]+/g, ' ').replace(FILLER, ' ')
    .split(' ').filter(Boolean).map((w) => w.replace(/^0+(?=\d)/, '')).join(' ')
}

const isBike = (s) => s.vehicle === 'bike'
const hasSpecs = (s) => Boolean(s.maxPowerKw || s.current || s.powerLabel || s.pillars?.length)

function readRow(source, item) {
  const specs = item.conn ? powerSpecs(item.conn) : item.current ? { current: item.current } : {}
  if (!specs) throw new Error(`${source.prefix}-${item.id}: công suất không đọc được`)
  if (!item.name || !inCountryBounds({ ...item, country: 'VN' })) {
    throw new Error(`${source.prefix}-${item.id}: thiếu tên hoặc tọa độ sai`)
  }
  return { item, specs, vehicle: item.vehicle ?? 'car' }
}

function fill(station, source, { item, specs }) {
  // Nhà mạng nhận điểm này là của mình, trước đó chưa rõ mạng.
  if (item.sameAs && station.brand === 'Khác') station.brand = source.brand
  const blank = !station.address || station.address === station.province
  if (blank && item.address && item.address !== item.province) {
    station.address = item.address
    station.addressUrl = item.url ?? source.addressUrl ?? source.url
  }
  if (!hasSpecs(station) && Object.keys(specs).length) {
    Object.assign(station, specs, { specsUrl: item.url ?? source.url })
  }
  if (!station.venueBrand && item.venueBrand) station.venueBrand = item.venueBrand
}

/** Ghép một-một: mỗi trạm đã có chỉ nhận một dòng của cùng nguồn. */
function matchRows(stations, source, rows) {
  const matches = new Map()
  const claimed = new Set()
  const claim = (row, station) => {
    matches.set(row, station)
    claimed.add(station.id)
  }
  const byId = new Map(stations.map((s) => [s.id, s]))
  for (const row of rows) {
    const { sameAs } = row.item
    if (!sameAs) continue
    const station = byId.get(sameAs)
    if (!station || claimed.has(sameAs)) throw new Error(`${source.prefix}-${row.item.id}: sameAs ${sameAs} không dùng được`)
    claim(row, station)
  }

  const network = stations.filter((s) => s.brand === source.brand)
  const pairs = []
  for (const row of rows) {
    if (matches.has(row)) continue
    const key = addressKey(row.item.address)
    for (const station of network) {
      if (isBike(station) !== (row.vehicle === 'bike')) continue
      const meters = distance(row.item, station)
      const sameAddress = key !== null && key === addressKey(station.address) && meters <= SAME_ADDRESS_M
      if (sameAddress || meters <= NEAR_M) pairs.push({ row, station, meters, sameAddress })
    }
  }
  // Địa chỉ trùng xét trước, rồi tới cặp gần nhau nhất.
  pairs.sort((a, b) => b.sameAddress - a.sameAddress || a.meters - b.meters)
  for (const { row, station } of pairs) {
    if (!matches.has(row) && !claimed.has(station.id)) claim(row, station)
  }
  return matches
}

export function mergeOfficial(existing, sources) {
  const stations = existing.map((s) => ({ ...s }))
  for (const source of sources) {
    const rows = source.items.map((item) => readRow(source, item))
    const matches = matchRows(stations, source, rows)
    const ids = new Set(stations.map((s) => s.id))
    for (const row of rows) {
      const { item, specs, vehicle } = row
      const station = matches.get(row)
      if (station) {
        fill(station, source, row)
        continue
      }
      if (source.fillOnly) throw new Error(`${source.prefix}-${item.id}: nguồn này chỉ dùng để bổ sung`)
      const id = `${source.prefix}-${item.id}`
      if (ids.has(id)) throw new Error(`trùng ID ${id}`)
      ids.add(id)
      stations.push({
        id, name: item.name, brand: source.brand, lat: item.lat, lng: item.lng,
        province: item.province, address: item.address, country: 'VN', vehicle,
        type: 'Chưa rõ', status: 'Chưa rõ', chargers: null, owner: 'Chưa rõ',
        ...(item.venueBrand && { venueBrand: item.venueBrand }), ...specs,
        source: item.url ?? source.url, sourceLabel: source.label, observedOn: source.observedOn,
        access: 'unverified', accessNote: ACCESS_NOTE
      })
    }
  }
  return stations
}

export const addOfficialA = (rawDir, existing) => mergeOfficial(existing,
  ['bitcharge.json', 'chargeplus.json', 'evpay.json'].map((file) => readRawJson(rawDir, file)))

// Đối chiếu sau khi nạp trạm trên UM890 để giữ mã đã chia sẻ.
export const addScpayAndNvcharge = (rawDir, existing) => mergeOfficial(existing,
  ['scpay.json', 'nvcharge.json'].map((file) => readRawJson(rawDir, file)))

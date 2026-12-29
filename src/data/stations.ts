import type { Station, StationsData } from '../types'
import { brandKey, REGISTERED_BRAND_KEYS } from '../utils/brands.ts'
import { isStationAvailable, stationMaxPower } from '../utils/pillars.ts'
import { loadFreshData } from '../native/freshData.ts'

export { brandKey }

const REGISTERED_SET = new Set(REGISTERED_BRAND_KEYS)

export async function fetchStations(): Promise<StationsData> {
  // Trong app: ưu tiên bản mới hơn đã tải về từ lần mở trước (trên web luôn là null).
  let data = await loadFreshData<StationsData>('stations')
  if (!data) {
    const res = await fetch('/data/stations.json').catch(() => {
      throw new Error('Không tải được dữ liệu trạm. Kiểm tra kết nối rồi thử lại.')
    })
    if (!res.ok) throw new Error(`Không tải được dữ liệu trạm (HTTP ${res.status})`)
    data = (await res.json()) as StationsData
  }
  // Điền mặc định ngay trên các object vừa parse (chưa ai giữ chúng), khỏi chép lại ~24.000 object.
  const dilabFetchedAt = data.dilabFetchedAt
  for (const s of data.stations) {
    if (!s.country) s.country = 'VN'
    if (s.observedOn == null && dilabFetchedAt && s.id.startsWith('dl-')) s.observedOn = dilabFetchedAt
    if (!s.mapAddress) s.mapAddress = ''
    if (!s.pillars) s.pillars = []
  }
  return { updatedAt: data.updatedAt, aliases: data.aliases, stations: data.stations }
}

type StationCollection = GeoJSON.FeatureCollection<GeoJSON.Point>

/**
 * Chia điểm trạm cho bản đồ: VinFast và mạng khác gom cụm riêng, còn trạm đang chọn
 * tách ra nguồn không gom cụm để luôn hiện thành ghim riêng (kể cả khi thu nhỏ bản đồ).
 * Giữ nguyên tọa độ đã tách xòe của toGeoJSON.
 */
export function splitStationSources(data: StationCollection, selectedId: string | null): {
  others: StationCollection; vinfast: StationCollection; selected: StationCollection
} {
  const others: StationCollection['features'] = []
  const vinfast: StationCollection['features'] = []
  const selected: StationCollection['features'] = []
  for (const f of data.features) {
    if (selectedId !== null && f.properties?.id === selectedId) selected.push(f)
    else (f.properties?.brandKey === 'vinfast' ? vinfast : others).push(f)
  }
  return {
    others: { ...data, features: others },
    vinfast: { ...data, features: vinfast },
    selected: { ...data, features: selected }
  }
}

// Cùng một mảng trạm thì dùng lại GeoJSON đã dựng: bản đồ cần nó cả lúc nạp kiểu bản đồ
// (style.load) lẫn khi dữ liệu đổi, và dựng lại cho ~24.000 trạm tốn cả trăm ms trên điện thoại.
const geoCache = new WeakMap<Station[], StationCollection>()

export function toGeoJSON(stations: Station[]): StationCollection {
  let geo = geoCache.get(stations)
  if (!geo) {
    geo = buildGeoJSON(stations)
    geoCache.set(stations, geo)
  }
  return geo
}

function buildGeoJSON(stations: Station[]): StationCollection {
  const coordGroups = new Map<string, Station[]>()
  for (const s of stations) {
    const key = `${s.lat.toFixed(6)},${s.lng.toFixed(6)}`
    const group = coordGroups.get(key)
    if (group) group.push(s)
    else coordGroups.set(key, [s])
  }

  const offsets = new Map<string, [number, number]>()
  for (const group of coordGroups.values()) {
    if (group.length < 2) continue
    const radius = 0.00016
    group.forEach((s, i) => {
      const angle = (2 * Math.PI * i) / group.length
      offsets.set(s.id, [s.lng + Math.cos(angle) * radius, s.lat + Math.sin(angle) * radius])
    })
  }

  return {
    type: 'FeatureCollection',
    features: stations.map((s) => {
      const active = s.status === 'Đang hoạt động'
      const busy = s.availability === 'busy' || s.pillars.some((p) => p.status === 'busy')
      const avail = isStationAvailable(s)
      const pinState = s.status === 'Tạm dừng' ? 'paused' : avail ? 'available' : busy ? 'busy' : 'unknown'
      const key = brandKey(s.brand)
      const iconKey = REGISTERED_SET.has(key) ? key : 'khac'
      return {
        type: 'Feature',
        id: s.id,
        geometry: { type: 'Point', coordinates: offsets.get(s.id) ?? [s.lng, s.lat] },
        properties: {
          id: s.id,
          brand: s.brand,
          brandKey: iconKey,
          name: s.name,
          address: s.address,
          status: s.status,
          type: s.type,
          chargers: s.chargers,
          maxPower: stationMaxPower(s),
          active,
          pinState
        }
      }
    })
  }
}

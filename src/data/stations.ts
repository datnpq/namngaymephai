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
    const res = await fetch('/data/stations.json')
    if (!res.ok) throw new Error(`Không tải được dữ liệu trạm (HTTP ${res.status})`)
    data = (await res.json()) as StationsData
  }
  return {
    updatedAt: data.updatedAt,
    aliases: data.aliases,
    stations: data.stations.map((s) => ({
      ...s,
      country: s.country || 'VN',
      observedOn: s.observedOn ?? (s.id.startsWith('dl-') ? data.dilabFetchedAt : undefined),
      mapAddress: s.mapAddress || '',
      pillars: s.pillars || []
    }))
  }
}

export function toGeoJSON(stations: Station[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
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

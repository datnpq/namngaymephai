import type { Station, StationsData } from '../types'

export function brandKey(brand: string): string {
  return brand.toLowerCase().replace(/[^a-z0-9]/g, '')
}

export async function fetchStations(): Promise<StationsData> {
  const res = await fetch('/data/stations.json')
  if (!res.ok) throw new Error(`Không tải được dữ liệu trạm (HTTP ${res.status})`)
  return res.json()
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
    features: stations.map((s) => ({
      type: 'Feature',
      id: s.id,
      geometry: { type: 'Point', coordinates: offsets.get(s.id) ?? [s.lng, s.lat] },
      properties: {
        id: s.id,
        brand: s.brand,
        brandKey: brandKey(s.brand),
        name: s.name,
        address: s.address,
        status: s.status,
        type: s.type,
        chargers: s.chargers,
        active: s.status === 'Đang hoạt động'
      }
    }))
  }
}

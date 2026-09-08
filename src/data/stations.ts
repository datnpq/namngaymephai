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
  return {
    type: 'FeatureCollection',
    features: stations.map((s) => ({
      type: 'Feature',
      id: s.id,
      geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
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

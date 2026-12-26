import type { AppMode, Place, PlacesData, Station } from '../types'
import { haversineKm } from '../utils/distance.ts'
import { loadFreshData } from '../native/freshData.ts'

const inFlight = new Map<Exclude<AppMode, 'stations'>, Promise<PlacesData>>()

/**
 * Tải danh sách quán, dùng chung một lần tải cho mỗi loại: tải trước (chạm vào tab, lúc rảnh)
 * và lúc mở tab không tải và parse file vài MB hai lần. Tải lỗi thì lần gọi sau thử lại.
 */
export function fetchPlaces(kind: Exclude<AppMode, 'stations'>): Promise<PlacesData> {
  let pending = inFlight.get(kind)
  if (!pending) {
    pending = loadPlaces(kind).then((data) => {
      if (!data.places.length) inFlight.delete(kind)
      return data
    })
    inFlight.set(kind, pending)
  }
  return pending
}

/** Tải trước dữ liệu quán, không báo lỗi. */
export function prefetchPlaces(kind: Exclude<AppMode, 'stations'>): void {
  void fetchPlaces(kind)
}

async function loadPlaces(kind: Exclude<AppMode, 'stations'>): Promise<PlacesData> {
  try {
    const fresh = await loadFreshData<PlacesData>(kind)
    if (fresh) return fresh
    const res = await fetch(`/data/${kind}.json`)
    if (!res.ok) return { updatedAt: '', places: [] }
    return await res.json()
  } catch {
    return { updatedAt: '', places: [] }
  }
}

export interface NearbyPlace {
  place: Place
  distanceKm: number
  walkMinutes: number
}

export function nearbyPlaces(
  origin: { lat: number; lng: number; country?: string },
  places: Place[],
  maxKm = 0.8,
  limit = 6
): NearbyPlace[] {
  if (places.length === 0) return []
  const matches: NearbyPlace[] = []
  const degPad = maxKm / 100 + 0.005
  for (const place of places) {
    if (origin.country && place.country !== origin.country) continue
    if (Math.abs(place.lat - origin.lat) > degPad || Math.abs(place.lng - origin.lng) > degPad) {
      continue
    }
    const distanceKm = haversineKm(origin, place)
    if (distanceKm <= maxKm) {
      matches.push({
        place,
        distanceKm,
        walkMinutes: Math.max(1, Math.round((distanceKm * 1000) / 75))
      })
    }
  }
  return matches.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, limit)
}

export function nearestStationForPlace(
  place: Place,
  stations: Station[]
): { station: Station; distanceKm: number } | null {
  if (place.kind === 'camping') {
    const station = stations.find(s => s.id === place.charger?.id)
    return station ? {station, distanceKm:haversineKm(place,station)} : null
  }
  if (place.nearStationId) {
    const direct = stations.find((s) => s.id === place.nearStationId)
    if (direct) {
      return { station: direct, distanceKm: place.nearStationKm ?? haversineKm(place, direct) }
    }
  }
  let best: Station | null = null
  let minKm = Infinity
  for (const s of stations) {
    if (s.country !== place.country) continue
    if (Math.abs(s.lat - place.lat) > 0.035 || Math.abs(s.lng - place.lng) > 0.035) continue
    const km = haversineKm(place, s)
    if (km < minKm) {
      minKm = km
      best = s
    }
  }
  return best && minKm <= 3 ? { station: best, distanceKm: minKm } : null
}

export function placesToGeoJSON(places: Place[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: places.map((p) => ({
      type: 'Feature',
      id: p.id,
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: {
        id: p.id,
        kind: p.kind,
        name: p.name,
        brand: p.brand || '',
        address: p.address,
        openHours: p.openHours || '',
        nearStationId: p.nearStationId || ''
      }
    }))
  }
}

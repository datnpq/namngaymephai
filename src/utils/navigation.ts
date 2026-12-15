import {
  fetchGoongDirection,
  fetchGoongPlaceDetail,
  isGoongApiConfigured,
  searchGoongPlaces
} from './goong.ts'
import { decodePolyline } from './polyline.ts'
import {
  fetchVietmapPlaceDetail,
  fetchVietmapRoute,
  isVietmapServicesConfigured,
  searchVietmapPlaces
} from './vietmap.ts'

export interface PlaceSuggestion {
  id: string
  provider: 'goong' | 'vietmap'
  title: string
  subtitle: string
}

export interface AnchorPoint {
  lat: number
  lng: number
  label: string
}

export interface RoutePreview {
  targetId: string
  provider: 'goong' | 'vietmap'
  distanceMeters: number
  durationSeconds: number
  coordinates: [number, number][]
}

export function isRoutingConfigured(): boolean {
  return isGoongApiConfigured() || isVietmapServicesConfigured()
}

export function formatRouteSummary(distanceMeters: number, durationSeconds: number): string {
  const km =
    distanceMeters < 1000
      ? `${Math.round(distanceMeters)} m`
      : distanceMeters < 10000
        ? `${(distanceMeters / 1000).toFixed(1)} km`
        : `${Math.round(distanceMeters / 1000)} km`
  const mins = Math.max(1, Math.round(durationSeconds / 60))
  const timeText =
    mins < 60
      ? `${mins} phút`
      : `${Math.floor(mins / 60)}g${mins % 60 > 0 ? ` ${mins % 60}p` : ''}`
  return `${km} · ~${timeText}`
}

export async function searchAddressSuggestions(
  query: string,
  opts?: { focus?: { lat: number; lng: number }; signal?: AbortSignal }
): Promise<PlaceSuggestion[]> {
  const q = query.trim()
  if (q.length < 3) return []

  if (isGoongApiConfigured()) {
    try {
      const items = await searchGoongPlaces(q, {
        location: opts?.focus,
        limit: 4,
        signal: opts?.signal
      })
      if (items.length > 0) {
        return items.slice(0, 4).map((p) => ({
          id: p.place_id,
          provider: 'goong',
          title: p.structured_formatting?.main_text || p.description,
          subtitle: p.structured_formatting?.secondary_text || ''
        }))
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e
    }
  }

  if (isVietmapServicesConfigured()) {
    const items = await searchVietmapPlaces(q, {
      focus: opts?.focus,
      signal: opts?.signal
    })
    return items.slice(0, 4).map((p) => ({
      id: p.ref_id,
      provider: 'vietmap',
      title: p.name || p.display || p.address || q,
      subtitle: p.address && p.address !== p.name ? p.address : ''
    }))
  }

  return []
}

export async function resolveSuggestionPoint(
  suggestion: PlaceSuggestion,
  signal?: AbortSignal
): Promise<AnchorPoint | null> {
  if (suggestion.provider === 'goong') {
    const detail = await fetchGoongPlaceDetail(suggestion.id, { signal })
    const loc = detail?.geometry?.location
    if (!loc || typeof loc.lat !== 'number' || typeof loc.lng !== 'number') return null
    return {
      lat: loc.lat,
      lng: loc.lng,
      label: detail.name || suggestion.title
    }
  }

  const detail = await fetchVietmapPlaceDetail(suggestion.id, { signal })
  if (!detail || typeof detail.lat !== 'number' || typeof detail.lng !== 'number') return null
  return {
    lat: detail.lat,
    lng: detail.lng,
    label: detail.name || detail.display || suggestion.title
  }
}

export async function fetchBestRoute(
  targetId: string,
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number },
  opts?: { vehicle?: 'car' | 'bike'; signal?: AbortSignal }
): Promise<RoutePreview | null> {
  const goongVehicle = opts?.vehicle === 'bike' ? 'bike' : 'car'
  const vmVehicle = opts?.vehicle === 'bike' ? 'motorcycle' : 'car'

  if (isGoongApiConfigured()) {
    try {
      const route = await fetchGoongDirection(origin, destination, {
        vehicle: goongVehicle,
        signal: opts?.signal
      })
      const encoded = route?.overview_polyline?.points
      const leg = route?.legs?.[0]
      if (encoded) {
        const coords = decodePolyline(encoded)
        if (coords.length >= 2) {
          return {
            targetId,
            provider: 'goong',
            distanceMeters: leg?.distance?.value ?? 0,
            durationSeconds: leg?.duration?.value ?? 0,
            coordinates: coords
          }
        }
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e
    }
  }

  if (isVietmapServicesConfigured()) {
    const route = await fetchVietmapRoute(origin, destination, {
      vehicle: vmVehicle,
      signal: opts?.signal
    })
    if (route?.points) {
      const coords = decodePolyline(route.points)
      if (coords.length >= 2) {
        return {
          targetId,
          provider: 'vietmap',
          distanceMeters: route.distance,
          durationSeconds: Math.round(route.time / 1000),
          coordinates: coords
        }
      }
    }
  }

  return null
}

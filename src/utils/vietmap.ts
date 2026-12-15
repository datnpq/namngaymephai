const VIETMAP_MAPS_BASE = 'https://maps.vietmap.vn/maps/styles'
const VIETMAP_API_BASE = 'https://maps.vietmap.vn/api'

export type VietmapStyleVariant = 'tm' | 'lm' | 'dm' | 'hm'
export type VietmapVehicle = 'car' | 'motorcycle' | 'truck' | 'walk'

export interface VietmapPoint {
  lat: number
  lng: number
}

export interface VietmapSearchResult {
  ref_id: string
  distance?: number
  address?: string
  name?: string
  display?: string
  boundaries?: Array<{
    type: number
    id: number
    name: string
    prefix: string
    full_name: string
  }>
}

export interface VietmapPlaceDetail {
  display?: string
  name?: string
  hs_num?: string
  street?: string
  ward?: string
  district?: string
  city?: string
  lat?: number
  lng?: number
}

export interface VietmapRouteInstruction {
  distance: number
  time: number
  text: string
  street_name?: string
}

export interface VietmapRoutePath {
  distance: number
  time: number
  points: string
  bbox?: number[]
  instructions?: VietmapRouteInstruction[]
}

export interface VietmapRouteResponse {
  code?: string
  paths?: VietmapRoutePath[]
}

function readTilesEnv(): string {
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_VIETMAP_TILES_KEY
      : undefined
  return typeof raw === 'string' ? raw.trim() : ''
}

function readServicesEnv(): string {
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_VIETMAP_SERVICES_KEY
      : undefined
  return typeof raw === 'string' ? raw.trim() : ''
}

export function getVietmapTilesKey(override?: string): string {
  return (override ?? readTilesEnv()).trim()
}

export function getVietmapServicesKey(override?: string): string {
  return (override ?? readServicesEnv()).trim()
}

export function isVietmapTilesConfigured(override?: string): boolean {
  return getVietmapTilesKey(override).length > 0
}

export function isVietmapServicesConfigured(override?: string): boolean {
  return getVietmapServicesKey(override).length > 0
}

export function vietmapStyleUrl(
  variant: VietmapStyleVariant = 'tm',
  apiKey?: string
): string | null {
  const key = getVietmapTilesKey(apiKey)
  if (!key) return null
  return `${VIETMAP_MAPS_BASE}/${variant}/style.json?apikey=${encodeURIComponent(key)}`
}

export function vietmapSearchUrl(
  query: string,
  opts?: { focus?: VietmapPoint; displayType?: number; apiKey?: string }
): string | null {
  const key = getVietmapServicesKey(opts?.apiKey)
  const text = query.trim()
  if (!key || !text) return null
  const params = new URLSearchParams({ apikey: key, text })
  if (opts?.focus) {
    params.set('focus', `${opts.focus.lat},${opts.focus.lng}`)
  }
  if (opts?.displayType !== undefined) {
    params.set('display_type', String(opts.displayType))
  }
  return `${VIETMAP_API_BASE}/search/v4?${params.toString()}`
}

export function vietmapPlaceUrl(refId: string, apiKey?: string): string | null {
  const key = getVietmapServicesKey(apiKey)
  const cleanRef = refId.trim()
  if (!key || !cleanRef) return null
  const params = new URLSearchParams({ apikey: key, refid: cleanRef })
  return `${VIETMAP_API_BASE}/place/v4?${params.toString()}`
}

export function vietmapRouteUrl(
  origin: VietmapPoint,
  destination: VietmapPoint,
  opts?: {
    vehicle?: VietmapVehicle
    pointsEncoded?: boolean
    annotations?: string
    apiKey?: string
  }
): string | null {
  const key = getVietmapServicesKey(opts?.apiKey)
  if (!key) return null
  const params = new URLSearchParams()
  params.set('apikey', key)
  params.set('vehicle', opts?.vehicle ?? 'car')
  params.append('point', `${origin.lat},${origin.lng}`)
  params.append('point', `${destination.lat},${destination.lng}`)
  if (opts?.pointsEncoded === false) {
    params.set('points_encoded', 'false')
  }
  if (opts?.annotations) {
    params.set('annotations', opts.annotations)
  }
  return `${VIETMAP_API_BASE}/route/v4?${params.toString()}`
}

export async function searchVietmapPlaces(
  query: string,
  opts?: { focus?: VietmapPoint; signal?: AbortSignal; apiKey?: string }
): Promise<VietmapSearchResult[]> {
  const url = vietmapSearchUrl(query, opts)
  if (!url) return []
  const res = await fetch(url, { signal: opts?.signal })
  if (!res.ok) throw new Error(`VietMap search error: ${res.status}`)
  const data = (await res.json()) as unknown
  return Array.isArray(data) ? (data as VietmapSearchResult[]) : []
}

export async function fetchVietmapPlaceDetail(
  refId: string,
  opts?: { signal?: AbortSignal; apiKey?: string }
): Promise<VietmapPlaceDetail | null> {
  const url = vietmapPlaceUrl(refId, opts?.apiKey)
  if (!url) return null
  const res = await fetch(url, { signal: opts?.signal })
  if (!res.ok) throw new Error(`VietMap place error: ${res.status}`)
  return (await res.json()) as VietmapPlaceDetail
}

export async function fetchVietmapRoute(
  origin: VietmapPoint,
  destination: VietmapPoint,
  opts?: {
    vehicle?: VietmapVehicle
    pointsEncoded?: boolean
    annotations?: string
    signal?: AbortSignal
    apiKey?: string
  }
): Promise<VietmapRoutePath | null> {
  const url = vietmapRouteUrl(origin, destination, opts)
  if (!url) return null
  const res = await fetch(url, { signal: opts?.signal })
  if (!res.ok) throw new Error(`VietMap route error: ${res.status}`)
  const data = (await res.json()) as VietmapRouteResponse
  return data.paths?.[0] ?? null
}

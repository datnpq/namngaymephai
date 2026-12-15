const GOONG_TILES_BASE = 'https://tiles.goong.io/assets'
const GOONG_API_BASE = 'https://rsapi.goong.io'

export type GoongStyleVariant =
  | 'goong_map_web'
  | 'goong_light_v2'
  | 'goong_map_dark'
  | 'navigation_day'
  | 'navigation_night'

export type GoongVehicle = 'car' | 'bike' | 'taxi' | 'truck' | 'hd'

export interface GoongPoint {
  lat: number
  lng: number
}

export interface GoongAutocompletePrediction {
  description: string
  place_id: string
  structured_formatting?: {
    main_text?: string
    secondary_text?: string
  }
  compound?: {
    district?: string
    commune?: string
    province?: string
  }
}

export interface GoongPlaceDetail {
  place_id?: string
  formatted_address?: string
  name?: string
  geometry?: {
    location?: GoongPoint
  }
}

export interface GoongRoute {
  overview_polyline?: {
    points?: string
  }
  legs?: Array<{
    distance?: { text?: string; value?: number }
    duration?: { text?: string; value?: number }
    steps?: Array<{
      html_instructions?: string
      distance?: { text?: string; value?: number }
      duration?: { text?: string; value?: number }
    }>
  }>
}

function readTilesEnv(): string {
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_GOONG_TILES_KEY
      : undefined
  return typeof raw === 'string' ? raw.trim() : ''
}

function readApiEnv(): string {
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_GOONG_API_KEY
      : undefined
  return typeof raw === 'string' ? raw.trim() : ''
}

export function getGoongTilesKey(override?: string): string {
  return (override ?? readTilesEnv()).trim()
}

export function getGoongApiKey(override?: string): string {
  return (override ?? readApiEnv()).trim()
}

export function isGoongTilesConfigured(override?: string): boolean {
  return getGoongTilesKey(override).length > 0
}

export function isGoongApiConfigured(override?: string): boolean {
  return getGoongApiKey(override).length > 0
}

export function goongStyleUrl(
  variant: GoongStyleVariant = 'goong_map_web',
  apiKey?: string
): string | null {
  const key = getGoongTilesKey(apiKey)
  if (!key) return null
  return `${GOONG_TILES_BASE}/${variant}.json?api_key=${encodeURIComponent(key)}`
}

export function goongAutocompleteUrl(
  input: string,
  opts?: { location?: GoongPoint; radiusMeters?: number; limit?: number; apiKey?: string }
): string | null {
  const key = getGoongApiKey(opts?.apiKey)
  const text = input.trim()
  if (!key || !text) return null
  const params = new URLSearchParams({ api_key: key, input: text })
  if (opts?.location) {
    params.set('location', `${opts.location.lat},${opts.location.lng}`)
  }
  if (opts?.radiusMeters !== undefined) {
    params.set('radius', String(opts.radiusMeters))
  }
  if (opts?.limit !== undefined) {
    params.set('limit', String(opts.limit))
  }
  return `${GOONG_API_BASE}/v2/place/autocomplete?${params.toString()}`
}

export function goongPlaceDetailUrl(placeId: string, apiKey?: string): string | null {
  const key = getGoongApiKey(apiKey)
  const cleanId = placeId.trim()
  if (!key || !cleanId) return null
  const params = new URLSearchParams({ api_key: key, place_id: cleanId })
  return `${GOONG_API_BASE}/v2/place/detail?${params.toString()}`
}

export function goongDirectionUrl(
  origin: GoongPoint,
  destination: GoongPoint,
  opts?: { vehicle?: GoongVehicle; alternatives?: boolean; apiKey?: string }
): string | null {
  const key = getGoongApiKey(opts?.apiKey)
  if (!key) return null
  const params = new URLSearchParams({
    api_key: key,
    origin: `${origin.lat},${origin.lng}`,
    destination: `${destination.lat},${destination.lng}`,
    vehicle: opts?.vehicle ?? 'car'
  })
  if (opts?.alternatives) {
    params.set('alternatives', 'true')
  }
  return `${GOONG_API_BASE}/v2/direction?${params.toString()}`
}

export async function searchGoongPlaces(
  input: string,
  opts?: { location?: GoongPoint; radiusMeters?: number; limit?: number; signal?: AbortSignal; apiKey?: string }
): Promise<GoongAutocompletePrediction[]> {
  const url = goongAutocompleteUrl(input, opts)
  if (!url) return []
  const res = await fetch(url, { signal: opts?.signal })
  if (!res.ok) throw new Error(`Goong autocomplete error: ${res.status}`)
  const data = (await res.json()) as { predictions?: GoongAutocompletePrediction[] }
  return Array.isArray(data.predictions) ? data.predictions : []
}

export async function fetchGoongPlaceDetail(
  placeId: string,
  opts?: { signal?: AbortSignal; apiKey?: string }
): Promise<GoongPlaceDetail | null> {
  const url = goongPlaceDetailUrl(placeId, opts?.apiKey)
  if (!url) return null
  const res = await fetch(url, { signal: opts?.signal })
  if (!res.ok) throw new Error(`Goong place detail error: ${res.status}`)
  const data = (await res.json()) as { result?: GoongPlaceDetail }
  return data.result ?? null
}

export async function fetchGoongDirection(
  origin: GoongPoint,
  destination: GoongPoint,
  opts?: { vehicle?: GoongVehicle; alternatives?: boolean; signal?: AbortSignal; apiKey?: string }
): Promise<GoongRoute | null> {
  const url = goongDirectionUrl(origin, destination, opts)
  if (!url) return null
  const res = await fetch(url, { signal: opts?.signal })
  if (!res.ok) throw new Error(`Goong direction error: ${res.status}`)
  const data = (await res.json()) as { routes?: GoongRoute[] }
  return data.routes?.[0] ?? null
}

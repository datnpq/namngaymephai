export type AppMode = 'stations' | 'cafes' | 'food' | 'fuel' | 'swap' | 'camping'

export type StationStatus = 'Đang hoạt động' | 'Tạm dừng' | 'Chưa rõ'
export type StationType = 'Công cộng' | 'Cá nhân' | 'Chưa rõ'

export type PillarStatus = 'available' | 'busy' | 'faulted' | 'unavailable' | 'unknown'
export type ConnectorStatus =
  | 'available'
  | 'charging'
  | 'preparing'
  | 'finishing'
  | 'faulted'
  | 'unavailable'
  | 'unknown'

export interface PillarConnector {
  id: number
  status: ConnectorStatus
}

export interface Pillar {
  name: string | null
  vendor: string | null
  model: string | null
  power: number | null
  current: 'AC' | 'DC' | null
  connectorType?: string | null
  errorCode?: string | null
  status: PillarStatus
  connectors: PillarConnector[]
}

export interface CommunityFact {
  pillars: number
  maxKw: number
  current: 'AC' | 'DC' | 'AC+DC'
  confirmed: boolean
}

export interface Station {
  id: string
  country: string
  code?: string | null
  brand: string
  owner: string
  name: string
  address: string
  province?: string | null
  type: StationType
  mapAddress: string
  status: StationStatus
  availability?: 'available' | 'busy' | 'offline'
  vehicle?: 'car' | 'bike' | 'all'
  maxPowerKw?: number | null
  powerLabel?: string | null
  is24h?: boolean
  parkingFee?: boolean | null
  lat: number
  lng: number
  chargers: number | null
  current?: 'AC' | 'DC'
  acPowerKw?: number
  rvSpecs?: boolean
  tramEvPorts?: string
  tramEvUrl?: string
  observedOn?: string
  source?: string
  sourceLabel?: string
  specsUrl?: string
  addressUrl?: string
  venueBrand?: string
  access?: 'internal' | 'unverified'
  accessNote?: string
  /** Ghim gần như chắc chắn sai chỗ: chỉ đường theo địa chỉ, không đưa vào Lịch trình */
  pinSuspect?: boolean
  /** Trạm do thành viên báo và đã được duyệt (mã cm-…) */
  contributed?: boolean
  /** Trạm DC có thêm cổng AC nhưng chưa rõ công suất AC */
  hasAc?: boolean
  /** Số trụ & kW do cộng đồng báo (ghép ở trình duyệt từ /api/facts) */
  community?: CommunityFact
  phone?: string | null
  image?: string | null
  updatedAt?: string | null
  pillars: Pillar[]
}

export interface StationsData {
  aliases?: Record<string, string>
  dilabFetchedAt?: string
  updatedAt: string
  stations: Station[]
}

export type PlaceKind = 'cafe' | 'restaurant' | 'fast_food' | 'fuel' | 'swap' | 'camping'

export interface Place {
  business?: import('./community/business.ts').Listing
  id: string
  country: string
  kind: PlaceKind
  sourcePath?: string
  source?: 'GlampTrip' | 'OSM'
  noTent?: boolean
  charger?: { id: string; name: string; km: number }
  campFacts?: import('./community/camping.ts').CampSummary
  name: string
  brand?: string | null
  address: string
  district?: string | null
  province?: string | null
  lat: number
  lng: number
  openHours?: string | null
  tags?: string[]
  nearStationId?: string | null
  nearStationKm?: number | null
}

export interface PlacesData {
  updatedAt: string
  places: Place[]
}

export interface PlaceFilter {
  query: string
  country: string
  province: string
  tag: string
  nearStationOnly: boolean
  hasHoursOnly: boolean
}

export type ChargeFilter = 'all' | 'dc' | 'dc60' | 'dc120' | 'ac' | 'unknown'
export type SortMode = 'auto' | 'power'

export interface StationFilter {
  query: string
  country: string
  type: 'all' | StationType
  vehicle: 'all' | 'car' | 'bike' | 'unknown'
  brand: string
  venueBrand: string
  vetcPartner: boolean
  province: string
  charge: ChargeFilter
  onlySaved: boolean
  onlyWithPower: boolean
  sort: SortMode
  /** Tất cả / chỉ VinFast / chỉ các mạng khác */
  network: 'all' | 'vinfast' | 'others'
}

export interface UserLocation {
  lat: number
  lng: number
}

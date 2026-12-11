export type StationStatus = 'Đang hoạt động' | 'Tạm dừng'
export type StationType = 'Công cộng' | 'Cá nhân'

export type PillarStatus = 'available' | 'unavailable' | 'unknown'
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
  status: PillarStatus
  connectors: PillarConnector[]
}

export interface Station {
  id: string
  brand: string
  owner: string
  name: string
  address: string
  type: StationType
  mapAddress: string
  status: StationStatus
  lat: number
  lng: number
  chargers: number
  pillars: Pillar[]
}

export interface StationsData {
  updatedAt: string
  stations: Station[]
}

export interface StationFilter {
  query: string
  status: 'all' | StationStatus
  type: 'all' | StationType
  brand: string
  onlyDc: boolean
  onlyAvailable: boolean
}

export interface UserLocation {
  lat: number
  lng: number
}

import type { Station } from '../types'

/** Xe vẽ trong minh họa trạm: trạm chỉ sạc xe máy vẽ xe máy, còn lại vẽ ô tô. */
export function stationArtVehicle(station: Pick<Station, 'vehicle'>): 'car' | 'bike' {
  return station.vehicle === 'bike' ? 'bike' : 'car'
}

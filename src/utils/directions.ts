export function directionsUrl(coords: { lat: number; lng: number }): string {
  const dest = encodeURIComponent(`${coords.lat},${coords.lng}`)
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}`
}

/** Chỉ đường tới trạm; ghim đáng ngờ thì tìm theo địa chỉ, không dẫn tới tọa độ sai. */
export function stationDirectionsUrl(station: { lat: number; lng: number; address: string; pinSuspect?: boolean }): string {
  if (!station.pinSuspect || !station.address) return directionsUrl(station)
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(station.address)}`
}

export function nearbyPlaceSearchUrl(
  coords: { lat: number; lng: number },
  query: string
): string {
  return `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${coords.lat},${coords.lng},16z`
}

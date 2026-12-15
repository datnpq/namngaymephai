export function directionsUrl(coords: { lat: number; lng: number }): string {
  const dest = encodeURIComponent(`${coords.lat},${coords.lng}`)
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}`
}

export function nearbyPlaceSearchUrl(
  coords: { lat: number; lng: number },
  query: string
): string {
  return `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${coords.lat},${coords.lng},16z`
}

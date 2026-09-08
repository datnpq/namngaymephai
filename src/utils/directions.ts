import type { Station } from '../types'

export function directionsUrl(station: Station): string {
  const destination = encodeURIComponent(`${station.lat},${station.lng}`)
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}`
}

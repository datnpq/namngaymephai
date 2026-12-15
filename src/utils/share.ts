import type { Place, Station } from '../types'

export function stationShareUrl(stationId: string): string {
  return `${window.location.origin}${window.location.pathname}?station=${encodeURIComponent(stationId)}`
}

export function placeShareUrl(place: Pick<Place, 'id' | 'kind'>): string {
  const mode = place.kind === 'cafe' ? 'cafes' : 'food'
  return `${window.location.origin}${window.location.pathname}?mode=${mode}&place=${encodeURIComponent(place.id)}`
}

async function shareUrl(title: string, text: string, url: string): Promise<'shared' | 'copied' | 'cancelled'> {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url })
      return 'shared'
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'cancelled'
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    return 'copied'
  } catch {
    window.prompt('Sao chép liên kết:', url)
    return 'copied'
  }
}

/** Trả về 'shared' nếu dùng Web Share API, 'copied' nếu đã sao chép clipboard, 'cancelled' nếu hủy */
export async function shareStation(station: Station): Promise<'shared' | 'copied' | 'cancelled'> {
  return shareUrl(
    station.name,
    `${station.name} — ${station.address || station.brand}`,
    stationShareUrl(station.id)
  )
}

export async function sharePlace(place: Place): Promise<'shared' | 'copied' | 'cancelled'> {
  return shareUrl(
    place.name,
    `${place.name} — ${place.address || place.province || ''}`,
    placeShareUrl(place)
  )
}

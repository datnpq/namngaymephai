import type { Station } from '../types'

export function stationShareUrl(stationId: string): string {
  return `${window.location.origin}${window.location.pathname}?station=${encodeURIComponent(stationId)}`
}

/** Trả về 'shared' nếu dùng Web Share API, 'copied' nếu đã sao chép clipboard, 'cancelled' nếu hủy */
export async function shareStation(station: Station): Promise<'shared' | 'copied' | 'cancelled'> {
  const url = stationShareUrl(station.id)
  if (navigator.share) {
    try {
      await navigator.share({
        title: station.name,
        text: `${station.name} — ${station.address || station.brand}`,
        url
      })
      return 'shared'
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'cancelled'
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    return 'copied'
  } catch {
    window.prompt('Sao chép liên kết trạm sạc:', url)
    return 'copied'
  }
}

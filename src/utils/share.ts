import { language, tr } from '../i18n/index.ts'
import { publicAppUrl } from '../platform.ts'
import type { Place, Station } from '../types'
import { track } from '../analytics.ts'
import { nativeApi } from '../native/bridge.ts'

export function stationShareUrl(stationId: string): string {
  return `${publicAppUrl()}?station=${encodeURIComponent(stationId)}${language === 'en' ? '&lang=en' : ''}`
}

export function placeShareUrl(place: Pick<Place, 'id' | 'kind'>): string {
  const mode = place.kind === 'fuel' || place.kind === 'swap' || place.kind === 'camping' ? place.kind : place.kind === 'cafe' ? 'cafes' : 'food'
  return `${publicAppUrl()}?mode=${mode}&place=${encodeURIComponent(place.id)}${language === 'en' ? '&lang=en' : ''}`
}

async function shareUrl(title: string, text: string, url: string): Promise<'shared' | 'copied' | 'cancelled'> {
  // Trong app: dùng bảng chia sẻ của máy. Lỗi thì rơi xuống cách của web.
  const native = await nativeApi()
  if (native) {
    try {
      return await native.share({ title, text, url })
    } catch {
      // Thử tiếp bằng Web Share / sao chép liên kết.
    }
  }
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
    window.prompt(tr('Sao chép liên kết:'), url)
    return 'copied'
  }
}

/** Trả về 'shared' nếu dùng Web Share API, 'copied' nếu đã sao chép clipboard, 'cancelled' nếu hủy */
export async function shareStation(station: Station): Promise<'shared' | 'copied' | 'cancelled'> {
  const result = await shareUrl(
    station.name,
    `${station.name} — ${station.address || station.brand}`,
    stationShareUrl(station.id)
  )
  if (result !== 'cancelled') track('share', { content_type: 'station', item_id: station.id, method: result })
  return result
}

export async function sharePlace(place: Place): Promise<'shared' | 'copied' | 'cancelled'> {
  const result = await shareUrl(
    place.name,
    `${place.name} — ${place.address || place.province || ''}`,
    placeShareUrl(place)
  )
  if (result !== 'cancelled') track('share', { content_type: place.kind, item_id: place.id, method: result })
  return result
}

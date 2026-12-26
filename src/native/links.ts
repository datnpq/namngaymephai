// Xử lý link cho app iOS/Android. File này không đụng tới trình duyệt nên test chạy được trong Node.

export interface AppLink {
  mode: 'stations' | 'cafes' | 'food' | 'fuel' | 'swap' | 'camping'
  station: string | null
  place: string | null
  trip: boolean
  nearMe: boolean
}

const APP_HOSTS = ['namngaymephai.com', 'www.namngaymephai.com']

/** Đọc link https://namngaymephai.com/app/?station=..&place=..&mode=.. giống cách bản web đọc URL. */
export function parseAppLink(raw: string): AppLink | null {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || !APP_HOSTS.includes(url.hostname)) return null
  if (url.pathname !== '/app' && !url.pathname.startsWith('/app/')) return null
  const q = url.searchParams
  const m = q.get('mode')
  const mode = m === 'cafes' || m === 'food' || m === 'fuel' || m === 'swap' || m === 'camping' ? m : 'stations'
  return {
    mode,
    station: mode === 'stations' ? q.get('station') || null : null,
    place: mode === 'stations' ? null : q.get('place') || null,
    trip: q.get('trip') === '1',
    nearMe: q.get('nearme') === '1'
  }
}

const STAYS_IN_WEBVIEW = ['javascript:', 'blob:', 'data:', 'about:']

/** Link phải mở bằng app/trình duyệt của máy (bản đồ, tel:, trang ngoài) thay vì trong WebView. */
export function isExternalHref(href: string, currentHost: string): boolean {
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return false
  }
  if (STAYS_IN_WEBVIEW.includes(url.protocol)) return false
  if (url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'capacitor:') {
    return url.host !== currentHost
  }
  return true
}

/**
 * Đổi link Google Maps đơn giản sang Apple Maps, dùng trên iPhone chưa cài Google Maps.
 * Tuyến có điểm dừng giữa đường thì giữ nguyên link Google (Apple Maps không nhận qua URL).
 */
export function appleMapsUrl(href: string): string | null {
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return null
  }
  if (!/(^|\.)google\.[a-z.]+$/.test(url.hostname)) return null
  if (url.pathname === '/maps/dir/' || url.pathname === '/maps/dir') {
    const dest = url.searchParams.get('destination')
    if (!dest || url.searchParams.has('waypoints')) return null
    const params = new URLSearchParams({ daddr: dest, dirflg: 'd' })
    const origin = url.searchParams.get('origin')
    if (origin) params.set('saddr', origin)
    return 'https://maps.apple.com/?' + params
  }
  const search = url.pathname.match(/^\/maps\/search\/([^/]+)\/@(-?[\d.]+),(-?[\d.]+)/)
  if (search) {
    let query = search[1]
    try {
      query = decodeURIComponent(query)
    } catch {
      // Giữ nguyên chuỗi nếu không giải mã được.
    }
    return 'https://maps.apple.com/?' + new URLSearchParams({ q: query, sll: `${search[2]},${search[3]}` })
  }
  return null
}

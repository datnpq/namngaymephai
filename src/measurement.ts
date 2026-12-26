// Các quy tắc thuần để test được trong Node, không đọc URL lúc import.
import { WEB_ORIGIN } from './platform.ts'

export function canMeasure(url: URL, production: boolean, automated: boolean, excluded: boolean) {
  return production && !automated && !excluded && url.origin === WEB_ORIGIN
}

export function safeLocation(url: URL, referrer = '') {
  // Khi người dùng bấm CTA trước lúc GA4 tải xong, giữ nguồn từ trang chủ.
  let source = url
  if (url.pathname === '/app/' && !url.searchParams.has('utm_source') && referrer) {
    try {
      const previous = new URL(referrer)
      if (previous.origin === WEB_ORIGIN && previous.pathname === '/') source = previous
    } catch { /* Không có nguồn hợp lệ. */ }
  }
  const page = new URL(url.pathname, WEB_ORIGIN)
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
    const value = source.searchParams.get(key)
    if (value && /^[a-z][a-z0-9_-]{0,63}$/i.test(value)) page.searchParams.set(key, value)
  }
  return page.href
}

// Thẻ đo tự động cũng có thể đọc trực tiếp location.href. Chỉ giữ tham số
// điều hướng của ứng dụng, UTM và các mã chiến dịch quảng cáo chuẩn.
export function cleanEntry(url: URL): string {
  const page = new URL(safeLocation(url))
  for (const key of ['station', 'place', 'mode', 'trip', 'nearme', 'gclid', 'gbraid', 'wbraid']) {
    const value = url.searchParams.get(key)
    if (value && /^[a-zA-Z0-9_-]{1,180}$/.test(value)) page.searchParams.set(key, value)
  }
  if (/^#[a-zA-Z][a-zA-Z0-9_-]*$/.test(url.hash)) page.hash = url.hash
  return page.href
}

export function safeReferrer(value: string) {
  try {
    const url = new URL(value)
    return /^https?:$/.test(url.protocol) ? url.origin + '/' : ''
  } catch {
    return ''
  }
}

export function vnDay(ms: number) {
  return Math.floor((ms + 7 * 3600000) / 86400000)
}

type Store = Pick<Storage, 'getItem' | 'setItem'>

// Mỗi ngày theo giờ Việt Nam chỉ tính một lần trên cùng trình duyệt.
export function cohortEvent(storage: Store, now: number): string | null {
  const day = vnDay(now)
  const first = storage.getItem('nnmp.firstDay')
  if (!first) {
    storage.setItem('nnmp.firstDay', String(day))
    return 'cohort_start'
  }
  const age = day - Number(first)
  if (![1, 7, 30].includes(age) || storage.getItem('nnmp.returnDay') === String(day)) return null
  storage.setItem('nnmp.returnDay', String(day))
  return 'return_d' + age
}

export function entryType(url: URL) {
  const p = url.searchParams
  if (p.get('trip') === '1') return 'trip'
  if (p.get('nearme') === '1') return 'nearby'
  if (p.has('place') || p.has('station')) return 'shared'
  if (['cafes', 'food', 'fuel', 'swap', 'camping'].includes(p.get('mode') ?? '')) return p.get('mode')!
  return 'stations'
}

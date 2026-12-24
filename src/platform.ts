// Nhận biết đang chạy trong app iOS/Android (Capacitor) hay trên web.
// Capacitor gắn window.Capacitor trước khi trang chạy, nên không cần import @capacitor/core
// (giữ file này chạy được trong Node khi test).

interface CapacitorGlobal {
  isNativePlatform?: () => boolean
  getPlatform?: () => string
}

const cap: CapacitorGlobal | undefined =
  typeof window !== 'undefined' ? (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor : undefined

export const isNative = Boolean(cap?.isNativePlatform?.())
export const nativePlatform = isNative ? cap?.getPlatform?.() ?? 'native' : 'web'

/** Địa chỉ web thật: app gọi API và tạo link chia sẻ về đây. */
export const WEB_ORIGIN = 'https://namngaymephai.com'

/** Trang liên hệ, cùng địa chỉ với Điều khoản và Chính sách bảo mật. */
export const CONTACT_URL = 'https://unikorn.vn/u/datngo2994'

/** Tiền tố cho /api/*: web gọi cùng nguồn, app gọi thẳng site thật. */
export const API_BASE = isNative ? WEB_ORIGIN : ''

/** Gốc của link chia sẻ /app/: trong app không được dùng https://localhost. */
export function publicAppUrl(): string {
  if (isNative || typeof window === 'undefined') return `${WEB_ORIGIN}/app/`
  return `${window.location.origin}${window.location.pathname}`
}

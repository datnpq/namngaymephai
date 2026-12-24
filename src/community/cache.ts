// Bản lưu tạm trên máy cho hồ sơ Community và bảng xếp hạng: mở ra là thấy ngay số lần trước,
// rồi mới thay bằng số mới từ máy chủ. Chỉ để hiển thị: điểm, cấp bậc vẫn do máy chủ quyết,
// không tính gì ở đây. Không import gì của trình duyệt để test chạy được trong Node.

export interface CacheStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export const LEADERBOARD_KEY = 'nnmp.cm.leaderboard'
export const ME_KEY = 'nnmp.cm.me'

function defaultStore(): CacheStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

interface Envelope<T> {
  v: 1
  at: number
  data: T
}

export function readCached<T>(key: string, isValid: (data: unknown) => data is T, store = defaultStore()): { data: T; at: number } | null {
  try {
    const raw = store?.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Envelope<unknown>> | null
    if (!parsed || parsed.v !== 1 || typeof parsed.at !== 'number' || !isValid(parsed.data)) return null
    return { data: parsed.data, at: parsed.at }
  } catch {
    return null
  }
}

export function writeCached<T>(key: string, data: T, now = Date.now(), store = defaultStore()): void {
  try {
    store?.setItem(key, JSON.stringify({ v: 1, at: now, data } satisfies Envelope<T>))
  } catch {
    // Hết chỗ hoặc bị chặn lưu: lần sau tải lại từ máy chủ, không sao.
  }
}

/** Xóa mọi bản lưu Community trên máy (đăng xuất, xóa tài khoản). */
export function clearCommunityCache(store = defaultStore()): void {
  for (const key of [ME_KEY, LEADERBOARD_KEY]) {
    try {
      store?.removeItem(key)
    } catch {
      // bỏ qua
    }
  }
}

// ---------- Kiểm tra hình dạng dữ liệu đọc lại ----------

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

export interface CachedLeaderboard {
  leaders: { rank: number; nickname: string; points: number; reportCount: number; level: string; vehicle: string | null }[]
  hunters?: { rank: number; nickname: string; points: number; stations: number; reports: number }[]
  vehicles: { total: number; nonVinFast: number; brands: { brand: string; share: number }[] } | null
}

export function isLeaderboard(x: unknown): x is CachedLeaderboard {
  if (!isObject(x) || !Array.isArray(x.leaders)) return false
  if (x.vehicles !== null && (!isObject(x.vehicles) || !Array.isArray(x.vehicles.brands))) return false
  if (x.hunters !== undefined && !(Array.isArray(x.hunters) && x.hunters.every((h) => isObject(h) && typeof h.nickname === 'string' && typeof h.points === 'number'))) return false
  return x.leaders.every((l) => isObject(l) && typeof l.rank === 'number' && typeof l.nickname === 'string' && typeof l.points === 'number')
}

export interface CachedMe<P, R> {
  uid: string
  profile: P
  reports: R[]
}

export function isMe(x: unknown): x is CachedMe<unknown, unknown> {
  return isObject(x) && typeof x.uid === 'string' && isObject(x.profile)
    && typeof x.profile.nickname === 'string' && typeof x.profile.points === 'number'
    && Array.isArray(x.profile.badges) && Array.isArray(x.reports)
}

/** Hồ sơ đã lưu của đúng người này; của tài khoản khác thì coi như không có. */
export function readMe<P, R>(uid: string, store = defaultStore()): CachedMe<P, R> | null {
  const cached = readCached(ME_KEY, isMe, store)
  return cached && cached.data.uid === uid ? (cached.data as CachedMe<P, R>) : null
}

export function writeMe<P, R>(uid: string, profile: P, reports: R[], now = Date.now(), store = defaultStore()): void {
  writeCached<CachedMe<P, R>>(ME_KEY, { uid, profile, reports }, now, store)
}

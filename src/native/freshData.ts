// Dữ liệu mới cho app: app đóng gói sẵn data/*.json và không có service worker,
// nên sau khi hiện dữ liệu đóng gói, app tải ngầm bản mới hơn từ web, cất vào IndexedDB
// và dùng ở lần mở sau. Mất mạng thì vẫn chạy bằng bản đang có.
import { isNative, WEB_ORIGIN } from '../platform.ts'

export type DataName = 'stations' | 'cafes' | 'food' | 'fuel' | 'swap' | 'camping'

/**
 * Phiên bản cách cất dữ liệu trong IndexedDB. Đổi dạng Meta hoặc dạng nội dung cất (hay app cần
 * dạng data/*.json khác) thì tăng số này: bản cất theo phiên bản khác bị bỏ qua và thay mới.
 */
export const CACHE_SCHEMA = 1

export interface Meta {
  schema: number
  updatedAt: string
  etag: string | null
  checkedAt: number
  stored: boolean
}

/** Thông tin bản đóng gói: ngày cập nhật và độ dài (String.length) của file. */
export interface BundledInfo {
  updatedAt: string | null
  length: number
}

/** Tem do scripts/finish-native-build.mjs ghi cạnh data/*.json trong bản build app. */
export const STAMP_PATH = '/data/stamp.json'

const DB_NAME = 'nnmp-data'
const STORE = 'files'
const DAY_MS = 24 * 60 * 60 * 1000
// Ít hơn mức này thì coi như file hỏng (dữ liệu thật có hàng nghìn dòng).
const MIN_ROWS: Record<DataName, number> = { stations: 1000, cafes: 100, food: 100, fuel: 100, swap: 10, camping: 10 }

/** Đọc "updatedAt" ở đầu file mà không cần parse cả chục MB JSON. */
export function peekUpdatedAt(text: string): string | null {
  const m = text.slice(0, 400).match(/^\s*\{\s*"updatedAt"\s*:\s*"([^"]+)"/)
  return m && !Number.isNaN(Date.parse(m[1])) ? m[1] : null
}

export function isNewer(a: string, b: string): boolean {
  return Date.parse(a) > Date.parse(b)
}

export function looksValid(name: DataName, data: unknown): boolean {
  if (!data || typeof data !== 'object') return false
  const rows = (data as Record<string, unknown>)[name === 'stations' ? 'stations' : 'places']
  return Array.isArray(rows) && rows.length >= MIN_ROWS[name]
}

/** Meta cất theo phiên bản khác (hoặc hỏng) thì coi như chưa có gì. */
export function usableMeta(meta: unknown): Meta | null {
  if (!meta || typeof meta !== 'object') return null
  const m = meta as Partial<Meta>
  if (m.schema !== CACHE_SCHEMA || typeof m.updatedAt !== 'string' || typeof m.checkedAt !== 'number') return null
  return m as Meta
}

/** Đọc mục của một file trong tem đóng gói; tem thiếu hoặc sai dạng thì trả null. */
export function stampEntry(stamp: unknown, name: DataName): BundledInfo | null {
  if (!stamp || typeof stamp !== 'object') return null
  const e = (stamp as Record<string, unknown>)[name]
  if (!e || typeof e !== 'object') return null
  const { updatedAt, length } = e as Record<string, unknown>
  if (typeof updatedAt !== 'string' || Number.isNaN(Date.parse(updatedAt))) return null
  if (typeof length !== 'number' || !Number.isFinite(length) || length <= 0) return null
  return { updatedAt, length }
}

/** Bản đã cất được dùng khi nó cùng phiên bản và mới hơn bản đóng gói (không rõ ngày đóng gói thì dùng). */
export function cachedWins(meta: unknown, bundled: BundledInfo | null): boolean {
  const m = usableMeta(meta)
  if (!m?.stored) return false
  return !bundled?.updatedAt || isNewer(m.updatedAt, bundled.updatedAt)
}

/** Bản vừa tải từ web đáng cất khi mới hơn bản đóng gói và không ngắn bất thường. */
export function shouldStore(remote: { updatedAt: string; length: number }, bundled: BundledInfo | null): boolean {
  if (!bundled) return true
  const newer = !bundled.updatedAt || isNewer(remote.updatedAt, bundled.updatedAt)
  return newer && remote.length >= bundled.length / 2
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    // IndexedDB kẹt thì bỏ qua, app vẫn dùng dữ liệu đóng gói.
    const timer = setTimeout(() => reject(new Error('indexedDB quá chậm')), 1500)
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => { clearTimeout(timer); resolve(req.result) }
    req.onerror = () => { clearTimeout(timer); reject(req.error) }
  })
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = run(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

const idbGet = <T>(key: string) => withStore<T | undefined>('readonly', (s) => s.get(key))
const idbPut = (key: string, value: unknown) => withStore('readwrite', (s) => s.put(value, key))
const idbDelete = (key: string) => withStore('readwrite', (s) => s.delete(key))
const metaKey = (name: DataName) => name + ':meta'

let stampPromise: Promise<unknown> | null = null

/** Tem đóng gói, đọc một lần mỗi phiên. Bản build cũ hoặc web không có tem: trả null. */
function bundledStamp(): Promise<unknown> {
  stampPromise ??= fetch(STAMP_PATH)
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null)
  return stampPromise
}

/**
 * Ngày và độ dài bản đóng gói: lấy từ tem nhỏ nếu có, khỏi đọc cả file ~11 MB.
 * Thiếu tem thì đọc file đóng gói như trước.
 */
async function bundledInfo(name: DataName): Promise<BundledInfo | null> {
  const fromStamp = stampEntry(await bundledStamp(), name)
  if (fromStamp) return fromStamp
  try {
    const res = await fetch(`/data/${name}.json`)
    if (!res.ok) return null
    const text = await res.text()
    return { updatedAt: peekUpdatedAt(text), length: text.length }
  } catch {
    return null
  }
}

async function forget(name: DataName, meta: Meta | null): Promise<void> {
  await idbDelete(name)
  if (meta) await idbPut(metaKey(name), { ...meta, stored: false } satisfies Meta)
  else await idbDelete(metaKey(name))
}

/**
 * Bản dữ liệu đã tải về từ lần mở trước, nếu nó mới hơn bản đóng gói trong app.
 * Trả về null (trên web luôn là null) thì nơi gọi đọc file đóng gói như bình thường.
 */
export async function loadFreshData<T>(name: DataName): Promise<T | null> {
  if (!isNative || typeof indexedDB === 'undefined') return null
  try {
    const raw = await idbGet<unknown>(metaKey(name))
    if (!raw) return null
    const meta = usableMeta(raw)
    // Bản cất theo phiên bản khác: bỏ, lần tải ngầm sau sẽ cất lại theo dạng mới.
    if (!meta) {
      await forget(name, null)
      return null
    }
    if (!meta.stored) return null
    // Sau khi cập nhật app, bản đóng gói có thể mới hơn bản đã cất.
    if (!cachedWins(meta, await bundledInfo(name))) {
      await forget(name, meta)
      return null
    }
    const text = await idbGet<string>(name)
    let data: unknown = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = null
    }
    if (looksValid(name, data)) return data as T
    await forget(name, meta)
    return null
  } catch {
    return null
  }
}

async function refreshOne(name: DataName): Promise<void> {
  const url = `${WEB_ORIGIN}/data/${name}.json`
  // Meta theo phiên bản khác coi như chưa có, để không bị ETag cũ chặn việc cất lại.
  const meta = usableMeta(await idbGet<unknown>(metaKey(name)))
  const now = Date.now()

  // Hỏi ETag trước để khỏi tải lại file lớn khi chưa có gì đổi.
  const head = await fetch(url, { method: 'HEAD', cache: 'no-store' })
  if (!head.ok) return
  const etag = head.headers.get('ETag')
  if (etag && meta?.etag === etag) {
    await idbPut(metaKey(name), { ...meta, checkedAt: now })
    return
  }
  // Máy chủ chưa cho đọc ETag: mỗi ngày chỉ tải lại một lần.
  if (!etag && meta && now - meta.checkedAt < DAY_MS) return

  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok || !(res.headers.get('Content-Type') || '').includes('json')) return
  const text = await res.text()
  const stamp = peekUpdatedAt(text)
  // Trang lỗi trả về HTML với mã 200 không được phép đè lên dữ liệu tốt.
  if (!stamp || !text.trimEnd().endsWith('}')) return

  const next: Meta = { schema: CACHE_SCHEMA, updatedAt: stamp, etag, checkedAt: now, stored: false }
  if (shouldStore({ updatedAt: stamp, length: text.length }, await bundledInfo(name))) {
    if (!(meta?.stored && meta.updatedAt === stamp)) await idbPut(name, text)
    await idbPut(metaKey(name), { ...next, stored: true } satisfies Meta)
  } else {
    await idbDelete(name)
    await idbPut(metaKey(name), next)
  }
}

/** Tải ngầm dữ liệu mới từ web. Không báo lỗi ra ngoài: mất mạng thì thôi, lần sau thử lại. */
export async function refreshData(names: DataName[] = ['stations', 'cafes', 'food', 'fuel', 'swap', 'camping']): Promise<void> {
  if (!isNative || typeof indexedDB === 'undefined') return
  if (typeof navigator !== 'undefined') {
    if (navigator.onLine === false) return
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return
  }
  for (const name of names) {
    try {
      await refreshOne(name)
    } catch {
      // Bỏ qua: không ảnh hưởng dữ liệu đang dùng.
    }
  }
}

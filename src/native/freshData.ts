// Dữ liệu mới cho app: app đóng gói sẵn data/*.json và không có service worker,
// nên sau khi hiện dữ liệu đóng gói, app tải ngầm bản mới hơn từ web, cất vào IndexedDB
// và dùng ở lần mở sau. Mất mạng thì vẫn chạy bằng bản đang có.
import { isNative, WEB_ORIGIN } from '../platform.ts'

export type DataName = 'stations' | 'cafes' | 'food'

interface Meta {
  updatedAt: string
  etag: string | null
  checkedAt: number
  stored: boolean
}

const DB_NAME = 'nnmp-data'
const STORE = 'files'
const DAY_MS = 24 * 60 * 60 * 1000
// Ít hơn mức này thì coi như file hỏng (dữ liệu thật có hàng nghìn dòng).
const MIN_ROWS: Record<DataName, number> = { stations: 1000, cafes: 100, food: 100 }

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

async function bundledText(name: DataName): Promise<string | null> {
  try {
    const res = await fetch(`/data/${name}.json`)
    return res.ok ? await res.text() : null
  } catch {
    return null
  }
}

async function forget(name: DataName, meta: Meta): Promise<void> {
  await idbDelete(name)
  await idbPut(metaKey(name), { ...meta, stored: false })
}

/**
 * Bản dữ liệu đã tải về từ lần mở trước, nếu nó mới hơn bản đóng gói trong app.
 * Trả về null (trên web luôn là null) thì nơi gọi đọc file đóng gói như bình thường.
 */
export async function loadFreshData<T>(name: DataName): Promise<T | null> {
  if (!isNative || typeof indexedDB === 'undefined') return null
  try {
    const meta = await idbGet<Meta>(metaKey(name))
    if (!meta?.stored) return null
    // Sau khi cập nhật app, bản đóng gói có thể mới hơn bản đã cất.
    const bundled = await bundledText(name)
    const bundledStamp = bundled ? peekUpdatedAt(bundled) : null
    if (bundledStamp && !isNewer(meta.updatedAt, bundledStamp)) {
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
  const meta = await idbGet<Meta>(metaKey(name))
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

  const bundled = await bundledText(name)
  const bundledStamp = bundled ? peekUpdatedAt(bundled) : null
  const newerThanBundle = !bundledStamp || isNewer(stamp, bundledStamp)
  const sizeOk = !bundled || text.length >= bundled.length / 2
  if (newerThanBundle && sizeOk) {
    if (!(meta?.stored && meta.updatedAt === stamp)) await idbPut(name, text)
    await idbPut(metaKey(name), { updatedAt: stamp, etag, checkedAt: now, stored: true } satisfies Meta)
  } else {
    await idbDelete(name)
    await idbPut(metaKey(name), { updatedAt: stamp, etag, checkedAt: now, stored: false } satisfies Meta)
  }
}

/** Tải ngầm dữ liệu mới từ web. Không báo lỗi ra ngoài: mất mạng thì thôi, lần sau thử lại. */
export async function refreshData(names: DataName[] = ['stations', 'cafes', 'food']): Promise<void> {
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

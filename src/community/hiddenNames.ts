// Tên trên bảng xếp hạng mà người dùng đã báo: ẩn ngay trên máy họ, kể cả khi chưa được duyệt.
import type { CacheStore } from './cache.ts'

export const HIDDEN_NAMES_KEY = 'nnmp.cm.hiddenNames'
const MAX = 200

function browserStore(): CacheStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function readHiddenNames(store: CacheStore | null = browserStore()): string[] {
  try {
    const list: unknown = JSON.parse(store?.getItem(HIDDEN_NAMES_KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function writeHiddenName(id: string, store: CacheStore | null = browserStore()): string[] {
  const list = [...readHiddenNames(store).filter((x) => x !== id), id].slice(-MAX)
  try {
    store?.setItem(HIDDEN_NAMES_KEY, JSON.stringify(list))
  } catch {
    // Không lưu được thì vẫn ẩn trong lần mở này.
  }
  return list
}

// Tem nhỏ cho data/*.json đóng gói trong app: ngày cập nhật và độ dài (số ký tự, như String.length),
// để app khỏi phải đọc cả file ~11 MB mỗi lần mở chỉ để so ngày. Đọc ở src/native/freshData.ts.
export const STAMP_FILE = 'stamp.json'
export const STAMP_NAMES = ['stations', 'cafes', 'food', 'fuel', 'swap', 'camping']

/** @returns {{ updatedAt: string, length: number } | null} */
export function stampOf(text) {
  const m = text.slice(0, 400).match(/^\s*\{\s*"updatedAt"\s*:\s*"([^"]+)"/)
  if (!m || Number.isNaN(Date.parse(m[1]))) return null
  return { updatedAt: m[1], length: text.length }
}

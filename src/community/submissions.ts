// Luật của "Báo trạm mới", dùng chung cho Cloudflare Functions, giao diện và script duyệt.
// File này không được dùng API trình duyệt hay Workers để còn chạy được trong `npm test`.
import { FOREIGN_BRAND_KEYS, REGISTERED_BRANDS } from '../utils/brands.ts'
import type { Current } from './rules.ts'

export type SubmissionStatus = 'pending' | 'approved' | 'rejected'

export interface StationSubmission {
  name: string
  /** Khóa trong BRAND_TABLE; 'khac' = Khác / không rõ. */
  brand: string
  address: string
  lat: number
  lng: number
  pillars: number | null
  maxKw: number | null
  current: Current | null
  /** Lời nhắn cho người duyệt, không công khai. */
  note: string | null
}

/** Trạm đã duyệt, đúng những gì API công khai trả ra. */
export interface PublicSubmission extends Omit<StationSubmission, 'note'> {
  id: string
  approvedAt: number
}

export interface MySubmission {
  key: string
  name: string
  brand: string
  status: SubmissionStatus
  /** false: người khác báo trước, mình là người xác nhận. */
  own: boolean
  /** Chỉ có khi trạm đang hiện trên bản đồ. */
  stationId: string | null
  createdAt: number
}

export interface SubmissionResult {
  outcome: 'created' | 'confirmed'
}

export const DAILY_SUBMISSION_LIMIT = 5
/** Gần hơn mức này thì hỏi "có phải trạm này không", và máy chủ coi hai đề xuất là một chỗ. */
export const SAME_PLACE_METERS = 100
export const COMMUNITY_ID_PREFIX = 'cm-'
export const LIMITS = { name: [3, 80], address: [5, 160], note: 200 } as const

// Cùng khung VN với scripts/lib/normalize.mjs (file đó dùng node:fs nên không import được ở đây).
export const VN_BOUNDS = { latMin: 8, latMax: 24, lngMin: 102, lngMax: 110 }

export const SUBMISSION_BRANDS = REGISTERED_BRANDS
  .filter(({ key }) => !FOREIGN_BRAND_KEYS.has(key))
  .map(({ key, name }) => ({ key, name: key === 'khac' ? 'Khác / không rõ' : name }))
  .sort((a, b) => Number(a.key === 'khac') - Number(b.key === 'khac') || a.name.localeCompare(b.name, 'vi'))
const BRAND_KEYS = new Set(SUBMISSION_BRANDS.map((b) => b.key))
const CURRENTS: Current[] = ['AC', 'DC', 'AC+DC']

/** Bỏ ký tự điều khiển, ký tự ẩn / đảo chiều chữ, gộp khoảng trắng. */
export function cleanText(input: unknown): string {
  if (typeof input !== 'string') return ''
  return input.normalize('NFC').replace(/[\p{Zl}\p{Zp}\t\r\n]/gu, ' ').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim()
}

const isBlank = (value: unknown) => value === undefined || value === null || value === ''
const isUnsafe = (text: string) => /[<>]|https?:|www\./i.test(text)

/** Trả về đề xuất đã chuẩn hóa, hoặc chuỗi lỗi tiếng Việt. */
export function validateSubmission(input: unknown): StationSubmission | string {
  if (!input || typeof input !== 'object') return 'Thiếu thông tin trạm'
  const r = input as Record<string, unknown>

  const { lat, lng } = r
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return 'Đặt ghim vị trí trạm trên bản đồ'
  }
  if (lat < VN_BOUNDS.latMin || lat > VN_BOUNDS.latMax || lng < VN_BOUNDS.lngMin || lng > VN_BOUNDS.lngMax) {
    return 'Hiện chỉ nhận trạm ở Việt Nam, kiểm tra lại ghim nhé'
  }

  const name = cleanText(r.name)
  if (name.length < LIMITS.name[0] || name.length > LIMITS.name[1]) {
    return `Tên trạm dài ${LIMITS.name[0]}–${LIMITS.name[1]} ký tự`
  }
  const address = cleanText(r.address)
  if (address.length < LIMITS.address[0] || address.length > LIMITS.address[1]) {
    return `Địa chỉ dài ${LIMITS.address[0]}–${LIMITS.address[1]} ký tự`
  }
  const note = cleanText(r.note)
  if (note.length > LIMITS.note) return `Ghi chú tối đa ${LIMITS.note} ký tự`
  if ([name, address, note].some(isUnsafe)) return 'Không dùng đường link hoặc ký tự < > nhé'

  if (typeof r.brand !== 'string' || !BRAND_KEYS.has(r.brand)) return 'Chọn mạng sạc trong danh sách'

  let pillars: number | null = null
  if (!isBlank(r.pillars)) {
    if (typeof r.pillars !== 'number' || !Number.isInteger(r.pillars) || r.pillars < 1 || r.pillars > 50) return 'Số trụ phải từ 1 đến 50'
    pillars = r.pillars
  }
  let maxKw: number | null = null
  if (!isBlank(r.maxKw)) {
    if (typeof r.maxKw !== 'number' || !Number.isFinite(r.maxKw) || r.maxKw < 3 || r.maxKw > 400) return 'Công suất phải từ 3 đến 400 kW'
    maxKw = Math.round(r.maxKw * 10) / 10
  }
  let current: Current | null = null
  if (!isBlank(r.current)) {
    if (!CURRENTS.includes(r.current as Current)) return 'Chọn loại dòng AC, DC hoặc cả hai'
    current = r.current as Current
  }

  const round = (v: number) => Math.round(v * 1e6) / 1e6
  return { name, brand: r.brand, address, lat: round(lat), lng: round(lng), pillars, maxKw, current, note: note || null }
}

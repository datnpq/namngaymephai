// Luật của Nằm Ngay Mé Phải Community, dùng chung cho Cloudflare Functions và giao diện.
// File này không được dùng API trình duyệt hay Workers để còn chạy được trong `npm test`.
import { isNicknameAllowed } from './nickname.ts'

export type Current = 'AC' | 'DC' | 'AC+DC'

export interface PillarReport {
  stationId: string
  pillars: number
  maxKw: number
  current: Current
}

export const POINTS = {
  report: 5, // gửi báo cáo số trụ & kW
  confirmed: 10, // thêm khi một người khác báo trùng khớp (cả hai cùng được)
  vehicle: 10, // một lần, khi khai báo xe của mình
  newStation: 20, // trạm mới mình báo được duyệt
  newStationOther: 50, // như trên, cho trạm ngoài VinFast (đang ưu tiên vì bản đồ còn thiếu)
  newStationConfirm: 5 // mình cũng báo đúng trạm đó khi nó còn chờ duyệt, và trạm được duyệt
} as const

/** Điểm cho người báo trạm mới, theo mạng sạc (khóa trong BRAND_TABLE). Chốt lúc gửi, cộng khi duyệt. */
export function newStationReward(brand: string): number {
  return brand === 'vinfast' ? POINTS.newStation : POINTS.newStationOther
}

export const DAILY_REPORT_LIMIT = 20

/** Số người khác nhau cùng báo một tên thì tên đó tự ẩn, chờ duyệt. */
export const NAME_REPORTS_TO_HIDE = 3
export const DAILY_NAME_REPORT_LIMIT = 10
/** Tên hiện thay cho tên đang bị ẩn. */
export const HIDDEN_NAME = 'Thành viên'

export interface Level {
  name: string
  min: number
}

export const LEVELS: Level[] = [
  { name: 'Lính mới', min: 0 },
  { name: 'Dân phượt', min: 50 },
  { name: 'Thổ địa', min: 200 },
  { name: 'Trùm sò', min: 500 }
]

export function levelFor(points: number): { level: Level; next: Level | null; progress: number } {
  let index = 0
  for (let i = 0; i < LEVELS.length; i++) if (points >= LEVELS[i].min) index = i
  const level = LEVELS[index]
  const next = LEVELS[index + 1] ?? null
  const progress = next ? Math.min(1, (points - level.min) / (next.min - level.min)) : 1
  return { level, next, progress }
}

export interface ContributorStats {
  reportCount: number
  confirmedCount: number
  firstCount: number
  hasVehicle?: boolean
}

export interface Badge {
  id: string
  name: string
  description: string
  earned: boolean
}

export function badgesFor(stats: ContributorStats): Badge[] {
  return [
    {
      id: 'chinh-chu',
      name: 'Chính chủ',
      description: 'Khai báo xe điện của mình',
      earned: Boolean(stats.hasVehicle)
    },
    {
      id: 'tho-san-tru',
      name: 'Thợ săn trụ',
      description: 'Báo số trụ & kW cho 5 trạm',
      earned: stats.reportCount >= 5
    },
    {
      id: 'nguoi-mo-duong',
      name: 'Người mở đường',
      description: 'Là người đầu tiên báo cho 3 trạm',
      earned: stats.firstCount >= 3
    },
    {
      id: 'mat-than',
      name: 'Mắt thần',
      description: '3 báo cáo được người khác xác nhận',
      earned: stats.confirmedCount >= 3
    }
  ]
}

const STATION_ID = /^[a-z0-9]+(-[a-z0-9]+)+$/i
const CURRENTS: Current[] = ['AC', 'DC', 'AC+DC']

// Trả về báo cáo đã chuẩn hóa, hoặc chuỗi lỗi tiếng Việt.
export function validateReport(input: unknown): PillarReport | string {
  if (!input || typeof input !== 'object') return 'Thiếu dữ liệu báo cáo'
  const r = input as Record<string, unknown>
  const stationId = typeof r.stationId === 'string' ? r.stationId.trim() : ''
  if (!STATION_ID.test(stationId) || stationId.length > 64) return 'Mã trạm không hợp lệ'
  const pillars = Number(r.pillars)
  if (!Number.isInteger(pillars) || pillars < 1 || pillars > 50) return 'Số trụ phải từ 1 đến 50'
  const maxKw = Number(r.maxKw)
  if (!Number.isFinite(maxKw) || maxKw < 3 || maxKw > 400) return 'Công suất phải từ 3 đến 400 kW'
  const current = r.current as Current
  if (!CURRENTS.includes(current)) return 'Chọn loại dòng AC, DC hoặc cả hai'
  return { stationId, pillars, maxKw: Math.round(maxKw * 10) / 10, current }
}

// Hai báo cáo khớp khi cùng số trụ, cùng loại dòng và công suất lệch không quá 10% (tối thiểu 2 kW).
export function reportsMatch(a: Omit<PillarReport, 'stationId'>, b: Omit<PillarReport, 'stationId'>): boolean {
  if (a.pillars !== b.pillars || a.current !== b.current) return false
  const tolerance = Math.max(2, Math.max(a.maxKw, b.maxKw) * 0.1)
  return Math.abs(a.maxKw - b.maxKw) <= tolerance
}

// Tên hiển thị công khai: lấy tên gọi (chữ cuối trong tên tiếng Việt), không bao giờ lộ email.
// Google trả tên kiểu "Họ Đệm Tên" (tên gọi là chữ cuối); Apple ghép "Tên Họ" (tên gọi là chữ đầu).
export function defaultNickname(displayName: string | null | undefined, provider?: string | null): string {
  const words = (displayName ?? '').trim().split(/\s+/).filter(Boolean)
  const name = words.length ? (provider === 'apple.com' ? words[0] : words[words.length - 1]) : ''
  return name && !name.includes('@') && isNicknameAllowed(name) ? name.slice(0, 24) : 'Phượt thủ'
}

export function cleanNickname(input: unknown): string | null {
  if (typeof input !== 'string') return null
  const name = input.replace(/\s+/g, ' ').trim()
  if (name.length < 2 || name.length > 24 || /[<>@]/.test(name) || !isNicknameAllowed(name)) return null
  return name
}

export function formatCommunityFact(fact: { pillars: number; maxKw: number; current: Current }): string {
  return `${fact.pillars} trụ · ${fact.current} ${fact.maxKw} kW`
}

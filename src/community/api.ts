import type { Visit, VisitSummary } from './visits.ts'
import type { CommunityFact } from '../types'
import type { Badge, Current } from './rules'
import type { MySubmission, PublicSubmission, StationSubmission, SubmissionResult } from './submissions'
import { readPublicSubmissions } from '../data/communityStations.ts'
// Đuôi .ts để file này import được trong Node (test luồng xóa tài khoản).
import { getIdToken } from '../firebase.ts'
import { API_BASE } from '../platform.ts'
import { LEADERBOARD_KEY, clearCommunityCache, isLeaderboard, readCached, writeCached } from './cache.ts'

export interface Profile {
  /** Mã của mình trên bảng xếp hạng (bản lưu cũ chưa có). */
  publicId?: string | null
  nickname: string
  /** Tên đang bị ẩn trên bảng xếp hạng, chờ duyệt. */
  nameHidden?: boolean
  points: number
  level: string
  nextLevel: { name: string; min: number } | null
  progress: number
  reportCount: number
  confirmedCount: number
  vehicle: string | null
  vehiclePublic: boolean
  vehicleBonus: boolean
  badges: Badge[]
}

export interface MyReport {
  stationId: string
  pillars: number
  maxKw: number
  current: Current
  confirmed: boolean
  updatedAt: number
}

export interface Leader {
  rank: number
  /** Mã để báo cáo tên; null khi tên đang bị ẩn, không có ở bản lưu cũ. */
  id?: string | null
  nickname: string
  points: number
  reportCount: number
  level: string
  vehicle: string | null
}

/** Thợ săn trụ trong tháng này. */
export interface Hunter {
  rank: number
  id?: string | null
  nickname: string
  points: number
  stations: number
  reports: number
}

export interface VehicleStats {
  total: number
  nonVinFast: number
  brands: { brand: string; share: number }[]
}

export interface ReportResult {
  pointsEarned: number
  confirmed: boolean
  updated: boolean
  profile: Profile
}

export async function request<T>(path: string, init: RequestInit = {}, auth = false): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body) headers.set('content-type', 'application/json')
  if (auth) {
    const token = await getIdToken()
    if (!token) throw new Error('Cần đăng nhập để dùng tính năng này')
    headers.set('authorization', `Bearer ${token}`)
  }
  // Mất mạng: fetch ném lỗi tiếng Anh của trình duyệt, đổi thành câu người dùng hiểu được.
  const res = await fetch(API_BASE + path, { ...init, headers }).catch(() => {
    throw new Error('Không kết nối được cộng đồng, thử lại sau.')
  })
  const body = (await res.json().catch(() => null)) as (T & { error?: string }) | null
  if (!res.ok || !body) throw new Error(body?.error ?? 'Không kết nối được cộng đồng, thử lại sau.')
  return body
}

/** null khi không tải được, để nơi gọi biết mà thử lại. */
export async function fetchFacts(): Promise<Record<string, CommunityFact> | null> {
  try {
    return (await request<{ facts: Record<string, CommunityFact> }>('/api/facts')).facts
  } catch {
    return null
  }
}

/** Trạm cộng đồng góp đã duyệt. Lỗi hoặc quá chậm thì trả null, bản đồ vẫn chạy bình thường. */
export async function fetchCommunityStations(): Promise<PublicSubmission[] | null> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 4000)
  try {
    return readPublicSubmissions((await request<{ stations: unknown }>('/api/community-stations', { signal: abort.signal })).stations)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchMySubmissions(): Promise<MySubmission[]> {
  return (await request<{ submissions: MySubmission[] }>('/api/submissions', {}, true)).submissions
}

export function sendSubmission(submission: StationSubmission) {
  return request<SubmissionResult>('/api/submissions', { method: 'POST', body: JSON.stringify(submission) }, true)
}

export function fetchMe() {
  return request<{ profile: Profile; reports: MyReport[] }>('/api/me', {}, true)
}

export interface ProfilePatch {
  nickname?: string
  vehicle?: string | null
  vehiclePublic?: boolean
}

export function updateProfile(patch: ProfilePatch) {
  return request<{ profile: Profile; pointsEarned: number }>('/api/me', { method: 'PATCH', body: JSON.stringify(patch) }, true)
}

/** Xóa hồ sơ Community trên máy chủ. Chỉ là một bước của việc xóa tài khoản: dùng deleteMyAccount() trong src/accountDeletion.ts. */
export async function deleteMe() {
  const result = await request<{ deleted: boolean; profileDeleted: boolean; reportsKept: number }>('/api/me', { method: 'DELETE' }, true)
  // Hồ sơ trên máy chủ đã mất: bỏ luôn bản lưu trên máy, kể cả khi các bước sau của việc xóa lỗi.
  forgetCommunityCache()
  return result
}

/** Báo cáo tên hiển thị không phù hợp trên bảng xếp hạng. */
export function reportName(target: string) {
  return request<{ hidden: boolean }>('/api/name-reports', { method: 'POST', body: JSON.stringify({ target }) }, true)
}

export function sendReport(report: { stationId: string; pillars: number; maxKw: number; current: Current }) {
  return request<ReportResult>('/api/reports', { method: 'POST', body: JSON.stringify(report) }, true)
}

export interface LeaderboardData {
  leaders: Leader[]
  /** Bản lưu cũ trên máy chưa có trường này. */
  hunters?: Hunter[]
  vehicles: VehicleStats | null
}

let leaderboardMemory: LeaderboardData | null = null
let leaderboardInflight: Promise<LeaderboardData> | null = null

/** Bảng xếp hạng lần trước (trong bộ nhớ hoặc trên máy) để vẽ ngay, chưa cần chờ mạng. */
export function cachedLeaderboard(): LeaderboardData | null {
  leaderboardMemory ??= (readCached(LEADERBOARD_KEY, isLeaderboard)?.data as LeaderboardData | undefined) ?? null
  return leaderboardMemory
}

/**
 * Tải bảng xếp hạng mới; nhiều nơi gọi cùng lúc thì dùng chung một request.
 * `fresh`: bỏ qua bộ đệm HTTP 60 giây (vừa đổi tên thì phải thấy tên mới).
 */
export function loadLeaderboard(fresh = false): Promise<LeaderboardData> {
  if (leaderboardInflight && !fresh) return leaderboardInflight
  const pending = request<LeaderboardData>('/api/leaderboard', fresh ? { cache: 'reload' } : {}).then((data) => {
    leaderboardMemory = data
    writeCached(LEADERBOARD_KEY, data)
    return data
  })
  leaderboardInflight = pending
  const done = () => {
    if (leaderboardInflight === pending) leaderboardInflight = null
  }
  pending.then(done, done)
  return pending
}

/** Đăng xuất / xóa tài khoản: bỏ hồ sơ và bảng xếp hạng đã lưu trên máy. */
export function forgetCommunityCache() {
  leaderboardMemory = null
  clearCommunityCache()
}

export function stationVisits(id: string, signedIn: boolean, action?: Visit | 'remove') {
  const options = !action ? {} : action === 'remove'
    ? { method: 'DELETE' }
    : { method: 'POST', body: JSON.stringify(action) }
  return request<VisitSummary>('/api/visits?station=' + encodeURIComponent(id), options, signedIn || !!action)
}

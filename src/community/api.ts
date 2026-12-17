import type { Visit, VisitSummary } from './visits.ts'
import type { CommunityFact } from '../types'
import type { Badge, Current } from './rules'
// Đuôi .ts để file này import được trong Node (test luồng xóa tài khoản).
import { getIdToken } from '../firebase.ts'
import { API_BASE } from '../platform.ts'

export interface Profile {
  nickname: string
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
  nickname: string
  points: number
  reportCount: number
  level: string
  vehicle: string | null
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

async function request<T>(path: string, init: RequestInit = {}, auth = false): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body) headers.set('content-type', 'application/json')
  if (auth) {
    const token = await getIdToken()
    if (!token) throw new Error('Cần đăng nhập để dùng tính năng này')
    headers.set('authorization', `Bearer ${token}`)
  }
  const res = await fetch(API_BASE + path, { ...init, headers })
  const body = (await res.json().catch(() => null)) as (T & { error?: string }) | null
  if (!res.ok || !body) throw new Error(body?.error ?? 'Không kết nối được cộng đồng, thử lại sau.')
  return body
}

export async function fetchFacts(): Promise<Record<string, CommunityFact>> {
  try {
    return (await request<{ facts: Record<string, CommunityFact> }>('/api/facts')).facts
  } catch {
    return {}
  }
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
export function deleteMe() {
  return request<{ deleted: boolean; profileDeleted: boolean; reportsKept: number }>('/api/me', { method: 'DELETE' }, true)
}

export function sendReport(report: { stationId: string; pillars: number; maxKw: number; current: Current }) {
  return request<ReportResult>('/api/reports', { method: 'POST', body: JSON.stringify(report) }, true)
}

export function fetchLeaderboard() {
  return request<{ leaders: Leader[]; vehicles: VehicleStats | null }>('/api/leaderboard')
}

export function stationVisits(id: string, signedIn: boolean, action?: Visit | 'remove') {
  const options = !action ? {} : action === 'remove'
    ? { method: 'DELETE' }
    : { method: 'POST', body: JSON.stringify(action) }
  return request<VisitSummary>('/api/visits?station=' + encodeURIComponent(id), options, signedIn || !!action)
}

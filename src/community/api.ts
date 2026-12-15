import type { CommunityFact } from '../types'
import type { Badge, Current } from './rules'
import { getIdToken } from '../firebase'

export interface Profile {
  nickname: string
  points: number
  level: string
  nextLevel: { name: string; min: number } | null
  progress: number
  reportCount: number
  confirmedCount: number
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
  const res = await fetch(path, { ...init, headers })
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

export function updateNickname(nickname: string) {
  return request<{ nickname: string }>('/api/me', { method: 'PATCH', body: JSON.stringify({ nickname }) }, true)
}

export function sendReport(report: { stationId: string; pillars: number; maxKw: number; current: Current }) {
  return request<ReportResult>('/api/reports', { method: 'POST', body: JSON.stringify(report) }, true)
}

export async function fetchLeaderboard(): Promise<Leader[]> {
  return (await request<{ leaders: Leader[] }>('/api/leaderboard')).leaders
}

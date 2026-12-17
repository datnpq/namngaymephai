import { useCallback, useEffect, useState } from 'react'
import type { CommunityFact } from '../types'
import type { AuthUser } from '../firebase'
import type { Current } from '../community/rules'
import { fetchFacts, fetchMe, sendReport, updateProfile, type MyReport, type Profile, type ProfilePatch } from '../community/api'
import { track } from '../analytics'

export interface CommunityToast {
  id: number
  text: string
}

export function useCommunity(user: AuthUser | null, active: boolean) {
  const [facts, setFacts] = useState<Record<string, CommunityFact>>({})
  const [factsLoaded, setFactsLoaded] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [reports, setReports] = useState<MyReport[]>([])
  const [toast, setToast] = useState<CommunityToast | null>(null)

  useEffect(() => {
    if (!active || factsLoaded) return
    setFactsLoaded(true)
    fetchFacts().then(setFacts)
  }, [active, factsLoaded])

  const refreshProfile = useCallback(async () => {
    if (!user) return
    try {
      const me = await fetchMe()
      setProfile(me.profile)
      setReports(me.reports)
    } catch {
      // Hồ sơ tải lại được sau, không chặn bản đồ.
    }
  }, [user])

  useEffect(() => {
    if (!user) {
      setProfile(null)
      setReports([])
      return
    }
    void refreshProfile()
  }, [user, refreshProfile])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3800)
    return () => clearTimeout(timer)
  }, [toast])

  async function report(stationId: string, pillars: number, maxKw: number, current: Current) {
    const before = profile?.level
    const result = await sendReport({ stationId, pillars, maxKw, current })
    setProfile(result.profile)
    setFacts((prev) => {
      const existing = prev[stationId]
      // Không đè dữ liệu đã xác nhận bằng một báo cáo lẻ chưa khớp.
      if (existing?.confirmed && !result.confirmed) return prev
      return { ...prev, [stationId]: { pillars, maxKw, current, confirmed: result.confirmed } }
    })
    track('community_report', { item_id: stationId, confirmed: result.confirmed, points: result.pointsEarned })
    const levelUp = before && result.profile.level !== before ? ` · Lên cấp ${result.profile.level}!` : ''
    const text = result.pointsEarned > 0
      ? `+${result.pointsEarned} điểm${result.confirmed ? ' · Đã khớp với người khác' : ''}${levelUp}`
      : result.updated ? 'Đã cập nhật báo cáo của bạn' : 'Đã ghi nhận'
    setToast({ id: Date.now(), text })
    void refreshProfile()
    return result
  }

  async function saveProfile(patch: ProfilePatch) {
    const res = await updateProfile(patch)
    setProfile(res.profile)
    if (res.pointsEarned > 0) {
      setToast({ id: Date.now(), text: `+${res.pointsEarned} điểm · Huy hiệu Chính chủ` })
    }
    return res.profile
  }

  const notify = (text: string) => setToast({ id: Date.now(), text })
  return { facts, profile, reports, toast, notify, report, refreshProfile, setProfile, saveProfile }
}

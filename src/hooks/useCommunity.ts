import { useCallback, useEffect, useRef, useState } from 'react'
import type { CommunityFact } from '../types'
import { hadSession, type AuthUser } from '../firebase'
import type { Current } from '../community/rules'
import { fetchFacts, fetchMe, forgetCommunityCache, sendReport, updateProfile, type MyReport, type Profile, type ProfilePatch } from '../community/api'
import { readMe, writeMe, type CachedMe } from '../community/cache'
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
  // Hồ sơ lưu trên máy từ lần trước: chỉ để vẽ ngay khi mở hồ sơ, không dùng cho logic
  // (đồng bộ xe, báo lên cấp…). `profile` ở trên luôn là số của máy chủ.
  const [cached, setCached] = useState<CachedMe<Profile, MyReport> | null>(null)
  const [toast, setToast] = useState<CommunityToast | null>(null)

  useEffect(() => {
    if (!active || factsLoaded) return
    setFactsLoaded(true)
    fetchFacts().then(setFacts)
  }, [active, factsLoaded])

  // Mở app và mở hồ sơ gần như cùng lúc thì chỉ gọi /api/me một lần.
  const inflight = useRef<{ uid: string; promise: Promise<void> } | null>(null)
  // `force`: sau khi gửi báo cáo phải lấy số mới, không dùng lại request đã bắt đầu từ trước.
  const refreshProfile = useCallback(async (force = false) => {
    if (!user) return
    if (!force && inflight.current?.uid === user.uid) return inflight.current.promise
    const promise = (async () => {
      try {
        const me = await fetchMe()
        setProfile(me.profile)
        setReports(me.reports)
        writeMe(user.uid, me.profile, me.reports)
      } catch {
        // Hồ sơ tải lại được sau, không chặn bản đồ.
      } finally {
        inflight.current = null
      }
    })()
    inflight.current = { uid: user.uid, promise }
    return promise
  }, [user])

  const uid = user?.uid ?? null
  useEffect(() => {
    setProfile(null)
    setReports([])
    if (!uid) {
      setCached(null)
      // Lúc mở app, user còn null trong khi Firebase khôi phục phiên: chỉ xóa bản lưu khi đã thật sự đăng xuất.
      if (!hadSession()) forgetCommunityCache()
      return
    }
    setCached(readMe<Profile, MyReport>(uid))
  }, [uid])

  useEffect(() => {
    void refreshProfile()
  }, [refreshProfile])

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
    void refreshProfile(true)
    return result
  }

  async function saveProfile(patch: ProfilePatch) {
    const res = await updateProfile(patch)
    setProfile(res.profile)
    if (user) writeMe(user.uid, res.profile, reports)
    if (res.pointsEarned > 0) {
      setToast({ id: Date.now(), text: `+${res.pointsEarned} điểm · Huy hiệu Chính chủ` })
    }
    return res.profile
  }

  const notify = (text: string) => setToast({ id: Date.now(), text })
  const mine = cached && cached.uid === user?.uid ? cached : null
  const displayProfile = profile ?? mine?.profile ?? null
  const displayReports = profile ? reports : mine?.reports ?? []
  return { facts, profile, reports, displayProfile, displayReports, toast, notify, report, refreshProfile, setProfile, saveProfile }
}

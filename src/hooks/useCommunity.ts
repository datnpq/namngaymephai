import { tr } from '../i18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CommunityFact } from '../types'
import { hadSession, type AuthUser } from '../firebase'
import type { Current } from '../community/rules'
import { fetchCommunityStations, fetchFacts, fetchMe, forgetCommunityCache, sendReport, updateProfile, type MyReport, type Profile, type ProfilePatch } from '../community/api'
import { readMe, writeMe, type CachedMe } from '../community/cache'
import type { PublicSubmission } from '../community/submissions'
import { track } from '../analytics'

export interface CommunityToast {
  id: number
  text: string
}

export function useCommunity(user: AuthUser | null, active: boolean) {
  const [facts, setFacts] = useState<Record<string, CommunityFact>>({})
  // null: chưa biết; []: không có hoặc không tải được.
  const [contributed, setContributed] = useState<PublicSubmission[] | null>(null)
  const [factsLoaded, setFactsLoaded] = useState(false)
  // Lần tải gần nhất của facts hoặc trạm cộng đồng bị hỏng.
  const [factsFailed, setFactsFailed] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [reports, setReports] = useState<MyReport[]>([])
  // `reports` đã là danh sách của máy chủ chưa (báo cáo / đổi tên trả về profile nhưng không kèm reports).
  const [reportsLoaded, setReportsLoaded] = useState(false)
  // Hồ sơ lưu trên máy từ lần trước: chỉ để vẽ ngay khi mở hồ sơ, không dùng cho logic
  // (đồng bộ xe, báo lên cấp…). `profile` ở trên luôn là số của máy chủ.
  const [cached, setCached] = useState<CachedMe<Profile, MyReport> | null>(null)
  const [toast, setToast] = useState<CommunityToast | null>(null)

  useEffect(() => {
    if (!active || factsLoaded) return
    setFactsLoaded(true)
    // Đặt cả hai trong một lần vẽ: mỗi lần danh sách trạm đổi, bản đồ phải dựng lại ~24.000 điểm.
    void Promise.all([fetchFacts(), fetchCommunityStations()]).then(([nextFacts, stations]) => {
      if (nextFacts) setFacts(nextFacts)
      setFactsFailed(!nextFacts || !stations)
      setContributed((prev) => stations ?? prev ?? [])
    })
  }, [active, factsLoaded])
  // Tải hỏng: thử lại khi có mạng hoặc khi quay lại app, không hỏi dồn dập.
  useEffect(() => {
    if (!factsFailed) return
    const retry = () => {
      if (document.hidden || !navigator.onLine) return
      setFactsFailed(false)
      setFactsLoaded(false)
    }
    window.addEventListener('online', retry)
    document.addEventListener('visibilitychange', retry)
    return () => {
      window.removeEventListener('online', retry)
      document.removeEventListener('visibilitychange', retry)
    }
  }, [factsFailed])

  // Mở app và mở hồ sơ gần như cùng lúc thì chỉ gọi /api/me một lần.
  const inflight = useRef<{ uid: string; promise: Promise<void> } | null>(null)
  // Chỉ nhận kết quả của request mới nhất, và chỉ khi vẫn đúng người đang đăng nhập:
  // trả về muộn sau khi đăng xuất thì không được ghi lại bản lưu vừa xóa.
  const sequence = useRef(0)
  const currentUid = useRef<string | null>(null)
  currentUid.current = user?.uid ?? null
  // `force`: sau khi gửi báo cáo phải lấy số mới, không dùng lại request đã bắt đầu từ trước.
  const refreshProfile = useCallback(async (force = false) => {
    if (!user) return
    if (!force && inflight.current?.uid === user.uid) return inflight.current.promise
    const seq = ++sequence.current
    const slot: { uid: string; promise: Promise<void> } = { uid: user.uid, promise: Promise.resolve() }
    slot.promise = (async () => {
      try {
        const me = await fetchMe()
        if (seq !== sequence.current || currentUid.current !== user.uid) return
        setProfile(me.profile)
        setReports(me.reports)
        setReportsLoaded(true)
        writeMe(user.uid, me.profile, me.reports)
      } catch {
        // Hồ sơ tải lại được sau, không chặn bản đồ.
      } finally {
        if (inflight.current === slot) inflight.current = null
      }
    })()
    inflight.current = slot
    return slot.promise
  }, [user])

  const uid = user?.uid ?? null
  useEffect(() => {
    setProfile(null)
    setReports([])
    setReportsLoaded(false)
    sequence.current++
    inflight.current = null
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
    const levelUp = before && result.profile.level !== before ? ` ${tr('· Lên cấp')} ${tr(result.profile.level)}!` : ''
    const text = result.pointsEarned > 0
      ? `+${result.pointsEarned} ${tr('điểm')}${result.confirmed ? tr(' · Đã khớp với người khác') : ''}${levelUp}`
      : result.updated ? 'Đã cập nhật báo cáo của bạn' : 'Đã ghi nhận'
    setToast({ id: Date.now(), text })
    void refreshProfile(true)
    return result
  }

  async function saveProfile(patch: ProfilePatch) {
    const res = await updateProfile(patch)
    setProfile(res.profile)
    if (user) writeMe(user.uid, res.profile, displayReports)
    if (res.pointsEarned > 0) {
      setToast({ id: Date.now(), text: `+${res.pointsEarned} điểm · Huy hiệu Chính chủ` })
    }
    return res.profile
  }

  const notify = (text: string) => setToast({ id: Date.now(), text })
  const mine = cached && cached.uid === user?.uid ? cached : null
  const displayProfile = profile ?? mine?.profile ?? null
  const displayReports = reportsLoaded ? reports : mine?.reports ?? []
  return { facts, contributed, failed: factsFailed, profile, reports, displayProfile, displayReports, toast, notify, report, refreshProfile, setProfile, saveProfile }
}

import { useCallback, useEffect, useRef, useState } from 'react'
import type { UserLocation } from '../types'
import { isNative } from '../platform'
import { nativeApi } from '../native/bridge'
import { haversineKm } from '../utils/distance'
import { browserProblem, LocationError, LOCATION_MESSAGES, locationProblemOf, type LocationProblem } from '../utils/locationProblem'

export function useGeolocation() {
  const [location, setLocation] = useState<UserLocation | null>(null)
  // Lúc nhận vị trí gần nhất; chỉ để hỏi "còn mới không", không cần vẽ lại.
  const locatedAt = useRef(0)
  useEffect(() => { if (location) locatedAt.current = Date.now() }, [location])
  const isStale = useCallback(() => Date.now() - locatedAt.current > 3 * 60000, [])
  const [error, setError] = useState<string | null>(null)
  // Object mới cho mỗi lần hỏng, nên hỏng hai lần liền vẫn báo được hai lần.
  const [failure, setFailure] = useState<{ problem: LocationProblem } | null>(null)
  const [locating, setLocating] = useState(false)

  const fail = useCallback((problem: LocationProblem, message = LOCATION_MESSAGES[problem]) => {
    setError(message)
    setFailure({ problem })
    setLocating(false)
  }, [])

  const locate = useCallback(() => {
    setLocating(true)
    setError(null)
    setFailure(null)
    if (isNative) {
      // Trong app: xin quyền vị trí của máy, báo rõ khi bị từ chối hoặc đang tắt GPS.
      nativeApi()
        .then((native) => {
          if (!native) throw new LocationError('failed')
          return native.locate()
        })
        .then((next) => {
          setLocation(next)
          setLocating(false)
        })
        .catch((err: unknown) => fail(locationProblemOf(err)))
      return
    }
    if (!navigator.geolocation) return fail('failed', 'Trình duyệt không hỗ trợ định vị')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setLocating(false)
      },
      (err) => {
        const problem = browserProblem(err.code)
        fail(problem, problem === 'denied' ? 'Không lấy được vị trí — hãy cho phép truy cập vị trí' : undefined)
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }, [fail])

  // App: chấm vị trí chạy theo xe sau khi bấm nút định vị trên bản đồ, tới khi app xuống nền.
  const stopWatch = useRef<(() => void) | null>(null)
  const watch = useCallback(async () => {
    if (!isNative || stopWatch.current) return
    let stop: (() => void) | undefined
    let ended = false
    stopWatch.current = () => {
      ended = true
      stop?.()
      stopWatch.current = null
    }
    const native = await nativeApi()
    // Dưới 25 m thì bỏ qua: mỗi lần đổi vị trí phải tính lại khoảng cách tới hàng chục nghìn trạm.
    const started = await native?.watchLocation((next) =>
      setLocation((prev) => (prev && haversineKm(prev, next) < 0.025 ? prev : next))
    ).catch(() => undefined)
    stop = started
    if (ended) stop?.()
  }, [])
  useEffect(() => {
    const onHide = () => { if (document.hidden) stopWatch.current?.() }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      stopWatch.current?.()
    }
  }, [])

  return { location, setLocation, error, failure, fail, locating, locate, watch, isStale }
}

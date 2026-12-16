import { useCallback, useState } from 'react'
import type { UserLocation } from '../types'
import { isNative } from '../platform'
import { nativeApi } from '../native/bridge'

export function useGeolocation() {
  const [location, setLocation] = useState<UserLocation | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)

  const locate = useCallback(() => {
    if (isNative) {
      // Trong app: xin quyền vị trí của máy, báo rõ khi bị từ chối hoặc đang tắt GPS.
      setLocating(true)
      setError(null)
      nativeApi()
        .then((native) => {
          if (!native) throw new Error('Chưa lấy được vị trí. Bạn thử lại nhé')
          return native.locate()
        })
        .then(setLocation)
        .catch((err: Error) => setError(err.message))
        .finally(() => setLocating(false))
      return
    }
    if (!navigator.geolocation) {
      setError('Trình duyệt không hỗ trợ định vị')
      return
    }
    setLocating(true)
    setError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setLocating(false)
      },
      () => {
        setError('Không lấy được vị trí — hãy cho phép truy cập vị trí')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }, [])

  return { location, setLocation, error, locating, locate }
}

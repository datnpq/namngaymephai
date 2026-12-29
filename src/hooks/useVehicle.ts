import { useCallback, useState } from 'react'
import { vehicleById, type VehicleOption } from '../community/vehicles'

const KEY = 'nnmp.vehicle'

export function readStoredVehicle(): VehicleOption | null {
  try {
    return vehicleById(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

/** Xe vừa chọn nhưng chưa gửi được lên hồ sơ (mất mạng), nhớ theo tài khoản. */
export interface UnsentVehicle { vehicle: string | null; vehiclePublic: boolean }
const UNSENT_KEY = 'nnmp.vehicleUnsent'

export function readUnsentVehicle(uid: string): UnsentVehicle | null {
  try {
    const saved = JSON.parse(localStorage.getItem(UNSENT_KEY) ?? 'null')
    // Quá một tuần thì bỏ: có thể đã đổi xe trên máy khác.
    if (saved?.uid !== uid || !(Date.now() - saved.at < 7 * 86400000) || (saved.vehicle !== null && !vehicleById(saved.vehicle))) return null
    return { vehicle: saved.vehicle, vehiclePublic: saved.vehiclePublic === true }
  } catch {
    return null
  }
}

export function writeUnsentVehicle(uid: string, choice: UnsentVehicle | null) {
  try {
    if (choice) localStorage.setItem(UNSENT_KEY, JSON.stringify({ uid, at: Date.now(), ...choice }))
    else localStorage.removeItem(UNSENT_KEY)
  } catch {
    // Không lưu được thì lần sau hồ sơ trên máy chủ được ưu tiên, như trước.
  }
}

export const sameChoice = (a: UnsentVehicle | null, b: UnsentVehicle) =>
  a?.vehicle === b.vehicle && a.vehiclePublic === b.vehiclePublic

// Xe của tôi: lưu trên máy, ai cũng chọn được, không cần đăng nhập.
export function useVehicle() {
  const [vehicle, setVehicleState] = useState<VehicleOption | null>(readStoredVehicle)

  const setVehicle = useCallback((id: string | null) => {
    const next = vehicleById(id)
    try {
      if (next) localStorage.setItem(KEY, next.id)
      else localStorage.removeItem(KEY)
    } catch {
      // Chế độ riêng tư: vẫn dùng được trong phiên này.
    }
    setVehicleState(next)
  }, [])

  return { vehicle, setVehicle }
}

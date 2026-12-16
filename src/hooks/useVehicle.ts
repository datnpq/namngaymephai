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

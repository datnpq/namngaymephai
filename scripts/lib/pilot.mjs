import { pilot } from '../../src/community/pilot.ts'

// Chỉ cập nhật nhãn theo ID, giữ nguyên vị trí và liên kết nhận quản lý.
export function applyPilot(place) {
  const info = pilot.get(place.id)
  if (!info) return
  place.name = info.name
  place.address = info.address
  place.district = info.district
}

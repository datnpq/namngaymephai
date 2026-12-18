// VETC công bố ngày 27/11/2026. Chỉ xác nhận ở cấp mạng.
const vetcPartners = new Set([
  'EBOOST', 'ESKY Charge', 'ChargeLink', 'Ford Việt Nam', 'Rabbit EVC',
  'SmartCharge', 'NVCharge', 'EVsafe', 'EVG'
])

export function isVetcPartner(brand: string) {
  return vetcPartners.has(brand)
}

/**
 * Mạng sạc mặc định của Lịch trình. `inherited` lấy từ bộ lọc trên bản đồ (thường theo "Xe của tôi"),
 * nhưng xe chọn trong Lịch trình mới quyết định: xe VinFast phải được dùng trạm VinFast, còn xe
 * khác VinFast không sạc được ở trạm VinFast. Lựa chọn khác (một mạng cụ thể, VETC) giữ nguyên.
 */
export function tripNetwork(inherited: string, model: string): string {
  if (!model) return inherited
  const vinfastCar = model.startsWith('VinFast')
  if (vinfastCar && inherited === 'others') return 'all'
  if (!vinfastCar && inherited === 'VinFast') return 'all'
  return inherited
}

/** Dùng chung cho cả gợi ý thủ công và tính điểm dừng theo pin. */
export function matchesNetwork(brand: string, choice: string): boolean {
  if (choice === 'others') return brand !== 'VinFast'
  if (choice === 'vetc') return isVetcPartner(brand)
  return choice === 'all' || choice === brand
}

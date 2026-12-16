// VETC công bố ngày 27/11/2026. Chỉ xác nhận ở cấp mạng.
const vetcPartners = new Set([
  'EBOOST', 'ESKY Charge', 'ChargeLink', 'Ford Việt Nam', 'Rabbit EVC',
  'SmartCharge', 'NVCharge', 'EVsafe', 'EVG'
])

export function isVetcPartner(brand: string) {
  return vetcPartners.has(brand)
}

/** Dùng chung cho cả gợi ý thủ công và tính điểm dừng theo pin. */
export function matchesNetwork(brand: string, choice: string): boolean {
  if (choice === 'others') return brand !== 'VinFast'
  if (choice === 'vetc') return isVetcPartner(brand)
  return choice === 'all' || choice === brand
}

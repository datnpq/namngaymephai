// Xe của thành viên: chỉ chọn trong danh sách cố định (không nhập tự do, không biển số).
// Dùng chung cho Cloudflare Functions, giao diện và test, nên không dùng API trình duyệt.

export type VehicleKind = 'car' | 'bike'
export type NetworkScope = 'all' | 'vinfast' | 'others'

export interface VehicleOption {
  id: string
  label: string
  brand: string
  kind: VehicleKind
  /** Tên dòng xe trong `cars` (utils/battery.ts) để điền sẵn khi lên lịch trình */
  tripModel?: string
}

export const VEHICLES: VehicleOption[] = [
  { id: 'vf3', label: 'VinFast VF 3', brand: 'VinFast', kind: 'car', tripModel: 'VinFast VF 3' },
  { id: 'vf5', label: 'VinFast VF 5', brand: 'VinFast', kind: 'car', tripModel: 'VinFast VF 5' },
  { id: 'vf6', label: 'VinFast VF 6', brand: 'VinFast', kind: 'car', tripModel: 'VinFast VF 6 Eco' },
  { id: 'vf7', label: 'VinFast VF 7', brand: 'VinFast', kind: 'car', tripModel: 'VinFast VF 7 Eco' },
  { id: 'vf8', label: 'VinFast VF 8', brand: 'VinFast', kind: 'car', tripModel: 'VinFast VF 8 Eco' },
  { id: 'vf9', label: 'VinFast VF 9', brand: 'VinFast', kind: 'car', tripModel: 'VinFast VF 9 Eco' },
  { id: 'vf-green', label: 'VinFast Green (Limo, Herio, Minio, Nerio)', brand: 'VinFast', kind: 'car' },
  { id: 'vf-other', label: 'VinFast dòng khác', brand: 'VinFast', kind: 'car' },
  { id: 'wuling-mini', label: 'Wuling Mini EV', brand: 'Wuling', kind: 'car' },
  { id: 'wuling-bingo', label: 'Wuling Bingo', brand: 'Wuling', kind: 'car' },
  { id: 'wuling', label: 'Wuling khác', brand: 'Wuling', kind: 'car' },
  { id: 'byd-atto3', label: 'BYD Atto 3', brand: 'BYD', kind: 'car', tripModel: 'BYD Atto 3 Dynamic' },
  { id: 'byd', label: 'BYD dòng khác (Dolphin, Seal, M6, Sealion)', brand: 'BYD', kind: 'car' },
  { id: 'mg', label: 'MG (MG4, ZS EV)', brand: 'MG', kind: 'car' },
  { id: 'hyundai', label: 'Hyundai (Ioniq 5, Kona)', brand: 'Hyundai', kind: 'car' },
  { id: 'kia', label: 'Kia (EV5, EV6, EV9)', brand: 'Kia', kind: 'car' },
  { id: 'geely', label: 'Geely / Zeekr', brand: 'Geely', kind: 'car' },
  { id: 'tesla', label: 'Tesla', brand: 'Tesla', kind: 'car' },
  { id: 'lux', label: 'Mercedes, BMW, Porsche, Audi…', brand: 'Xe sang', kind: 'car' },
  { id: 'car-other', label: 'Ô tô điện hãng khác', brand: 'Khác', kind: 'car' },
  { id: 'vf-bike', label: 'Xe máy điện VinFast', brand: 'VinFast', kind: 'bike' },
  { id: 'datbike', label: 'Dat Bike', brand: 'Dat Bike', kind: 'bike' },
  { id: 'yadea', label: 'Yadea', brand: 'Yadea', kind: 'bike' },
  { id: 'selex', label: 'Selex', brand: 'Selex', kind: 'bike' },
  { id: 'bike-other', label: 'Xe máy điện hãng khác', brand: 'Khác', kind: 'bike' }
]

export function vehicleById(id: unknown): VehicleOption | null {
  return typeof id === 'string' ? VEHICLES.find((v) => v.id === id) ?? null : null
}

export function isVinFastVehicle(v: VehicleOption | null): boolean {
  return v?.brand === 'VinFast'
}

export function isVinFastNetwork(brand: string): boolean {
  return brand === 'VinFast'
}

/** Xe ngoài VinFast mặc định chỉ thấy trạm ngoài VinFast; chưa chọn xe hoặc đi VinFast thì thấy hết. */
export function defaultScope(v: VehicleOption | null): NetworkScope {
  return v && !isVinFastVehicle(v) ? 'others' : 'all'
}

export function inScope(brand: string, scope: NetworkScope): boolean {
  if (scope === 'vinfast') return isVinFastNetwork(brand)
  if (scope === 'others') return !isVinFastNetwork(brand)
  return true
}

export interface VehicleShare {
  brand: string
  share: number
}

/** Thống kê ẩn danh theo hãng; chỉ trả khi đủ đông để không lộ ai đi xe gì. */
export const MIN_VEHICLE_STATS = 5

export function vehicleShares(counts: Record<string, number>): { total: number; brands: VehicleShare[]; nonVinFast: number } | null {
  const byBrand = new Map<string, number>()
  let total = 0
  for (const [id, n] of Object.entries(counts)) {
    const v = vehicleById(id)
    if (!v || n <= 0) continue
    total += n
    byBrand.set(v.brand, (byBrand.get(v.brand) ?? 0) + n)
  }
  if (total < MIN_VEHICLE_STATS) return null
  const brands = [...byBrand.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([brand, n]) => ({ brand, share: Math.round((n / total) * 100) }))
  const nonVinFast = Math.round(((total - (byBrand.get('VinFast') ?? 0)) / total) * 100)
  return { total, brands, nonVinFast }
}

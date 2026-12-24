// Ghép trạm do cộng đồng góp (đã duyệt) vào danh sách trạm. Không dùng API trình duyệt để test chạy được trong Node.
import type { CommunityFact, Station } from '../types'
import { formatCommunityFact } from '../community/rules.ts'
import { COMMUNITY_ID_PREFIX, SAME_PLACE_METERS, type PublicSubmission } from '../community/submissions.ts'
import { getBrandMeta } from '../utils/brands.ts'
import { haversineKm } from '../utils/distance.ts'

export const isCommunityStationId = (id: string) => id.startsWith(COMMUNITY_ID_PREFIX)

/** Dữ liệu từ mạng: bỏ dòng hỏng thay vì để hỏng cả bản đồ. */
export function readPublicSubmissions(input: unknown): PublicSubmission[] {
  if (!Array.isArray(input)) return []
  return (input as Partial<PublicSubmission>[]).filter((s): s is PublicSubmission =>
    typeof s?.id === 'string' && isCommunityStationId(s.id) && typeof s.name === 'string' && typeof s.brand === 'string' &&
    typeof s.address === 'string' && Number.isFinite(s.lat) && Number.isFinite(s.lng))
}

// Bộ lọc tỉnh cần đúng tên tỉnh như dữ liệu có sẵn: lấy theo trạm gần nhất (trong ~30 km).
function provinceNear(at: { lat: number; lng: number }, stations: Station[]): string | null {
  const lngScale = Math.cos((at.lat * Math.PI) / 180)
  let best = 0.27 ** 2
  let province: string | null = null
  for (const s of stations) {
    const dLat = s.lat - at.lat
    const dLng = (s.lng - at.lng) * lngScale
    const d = dLat * dLat + dLng * dLng
    if (d < best && s.province && s.country === 'VN') {
      best = d
      province = s.province
    }
  }
  return province
}

function toStation(s: PublicSubmission, reported: CommunityFact | undefined, base: Station[]): Station {
  // Báo cáo số trụ & kW mới hơn thay cho số người báo trạm đã điền.
  const fact = reported ?? (s.pillars && s.maxKw && s.current
    ? { pillars: s.pillars, maxKw: s.maxKw, current: s.current, confirmed: false }
    : undefined)
  const current = fact?.current ?? s.current
  return {
    id: s.id,
    country: 'VN',
    brand: getBrandMeta(s.brand).name,
    owner: 'Chưa rõ',
    name: s.name,
    address: s.address,
    province: provinceNear(s, base),
    type: 'Chưa rõ',
    mapAddress: '',
    status: 'Chưa rõ',
    access: 'unverified',
    contributed: true,
    lat: s.lat,
    lng: s.lng,
    chargers: fact?.pillars ?? s.pillars,
    maxPowerKw: fact?.maxKw ?? s.maxKw,
    current: current === 'AC' ? 'AC' : current ? 'DC' : undefined,
    hasAc: current === 'AC+DC' || undefined,
    powerLabel: fact ? formatCommunityFact(fact) : null,
    community: fact,
    updatedAt: Number.isFinite(s.approvedAt) ? new Date(s.approvedAt).toISOString() : null,
    pillars: []
  }
}

/** Không có trạm góp thì trả lại đúng mảng cũ, để GeoJSON đã dựng (nhớ theo mảng) được dùng tiếp. */
export function withCommunityStations(
  stations: Station[],
  contributed: PublicSubmission[],
  facts: Record<string, CommunityFact>
): Station[] {
  if (!contributed.length) return stations
  return [...stations, ...contributed.map((s) => toStation(s, facts[s.id], stations))]
}

/** Trạm đã có quanh ghim, gần nhất trước. */
export function stationsAround(at: { lat: number; lng: number }, stations: Station[], meters = SAME_PLACE_METERS) {
  const pad = (meters / 111195) * 1.5
  return stations
    .filter((s) => Math.abs(s.lat - at.lat) < pad && Math.abs(s.lng - at.lng) < pad)
    .map((station) => ({ station, meters: Math.round(haversineKm(at, station) * 1000) }))
    .filter((s) => s.meters <= meters)
    .sort((a, b) => a.meters - b.meters)
}

import type { ChargeFilter, ConnectorStatus, Pillar, PillarStatus, Station } from '../types'

export const PILLAR_STATUS_LABEL: Record<PillarStatus, string> = {
  available: 'Sẵn sàng',
  busy: 'Đang sạc',
  faulted: 'Lỗi',
  unavailable: 'Không khả dụng',
  unknown: 'Không rõ'
}

export const CONNECTOR_STATUS_LABEL: Record<ConnectorStatus, string> = {
  available: 'Sẵn sàng',
  charging: 'Đang sạc',
  preparing: 'Chuẩn bị',
  finishing: 'Kết thúc phiên',
  faulted: 'Lỗi',
  unavailable: 'Không khả dụng',
  unknown: 'Không rõ'
}

export function formatConnectorType(connectorType?: string | null): string | null {
  if (connectorType === 'TWO_CONNECTOR') return '2 súng sạc'
  if (connectorType === 'ONE_CONNECTOR') return '1 súng sạc'
  return connectorType || null
}

export function pillarLabel(pillar: Pillar): string {
  const parts = []
  if (pillar.current) parts.push(pillar.current)
  if (pillar.power) parts.push(`${pillar.power} kW`)
  return parts.join(' ') || 'Trụ sạc'
}

export function availableCount(pillars: Pillar[]): number {
  return pillars.filter((p) => p.status === 'available').length
}

export function isStationAvailable(station: Station): boolean {
  if (station.status !== 'Đang hoạt động') return false
  if (station.pillars.length > 0) {
    return station.pillars.some((p) => p.status === 'available')
  }
  return station.availability === 'available'
}

export function stationMaxPower(station: Station): number | null {
  let max = station.maxPowerKw ?? 0
  for (const p of station.pillars) {
    if (p.power && p.power > max) max = p.power
  }
  return max > 0 ? max : null
}

export interface StationPillarStats {
  totalPillars: number
  availablePillars: number
  busyPillars: number
  faultedPillars: number
  unavailablePillars: number
  totalConnectors: number
  availableConnectors: number
  maxPowerKw: number | null
  currents: ('DC' | 'AC')[]
}

export function stationStats(station: Station): StationPillarStats {
  const active = station.status === 'Đang hoạt động'
  let availablePillars = 0
  let busyPillars = 0
  let faultedPillars = 0
  let unavailablePillars = 0
  let totalConnectors = 0
  let availableConnectors = 0
  let maxPower = station.maxPowerKw ?? 0
  const currentsSet = new Set<'DC' | 'AC'>()
  if (station.acPowerKw || station.hasAc) currentsSet.add('AC')
  if (station.current) currentsSet.add(station.current)

  for (const p of station.pillars) {
    if (p.current) currentsSet.add(p.current)
    if (p.power && p.power > maxPower) maxPower = p.power
    if (active) {
      if (p.status === 'available') availablePillars += 1
      else if (p.status === 'busy') busyPillars += 1
      else if (p.status === 'faulted') faultedPillars += 1
      else if (p.status === 'unavailable') unavailablePillars += 1
    } else {
      unavailablePillars += 1
    }
    for (const c of p.connectors) {
      totalConnectors += 1
      if (active && p.status !== 'unavailable' && c.status === 'available') {
        availableConnectors += 1
      }
    }
  }

  const currents: ('DC' | 'AC')[] = []
  if (currentsSet.has('DC')) currents.push('DC')
  if (currentsSet.has('AC')) currents.push('AC')

  return {
    totalPillars: station.pillars.length,
    availablePillars,
    busyPillars,
    faultedPillars,
    unavailablePillars,
    totalConnectors,
    availableConnectors,
    maxPowerKw: maxPower > 0 ? maxPower : null,
    currents
  }
}

/** Tóm tắt cấu hình trụ, ví dụ: "DC 120 kW ×2 · AC 22 kW" */
export function pillarSummary(pillars: Pillar[]): string {
  const groups = new Map<string, number>()
  for (const p of pillars) {
    const key = pillarLabel(p)
    groups.set(key, (groups.get(key) ?? 0) + 1)
  }
  return [...groups.entries()]
    .map(([label, count]) => (count > 1 ? `${label} ×${count}` : label))
    .join(' · ')
}

/** Công suất không xác định được dòng điện (ví dụ AC 22 kW). */
export function matchesCharge(station: Station, filter: ChargeFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'dc60' || filter === 'dc120') {
    return (stationMaxPower(station) ?? 0) >= (filter === 'dc60' ? 60 : 120)
  }
  if (filter === 'ac' && (station.acPowerKw || station.hasAc)) return true
  if (filter === 'unknown') return !station.current && !station.pillars.some((p) => p.current)
  const current = filter === 'dc' ? 'DC' : 'AC'
  return station.current === current || station.pillars.some((p) => p.current === current)
}

// Dòng thay cho "Chưa rõ công suất" khi nguồn dữ liệu không có trụ/kW:
// nói những gì đã biết (loại xe, giờ mở) và nói rõ phần còn thiếu.
export function knownChargeFacts(station: Station): string {
  const parts: string[] = []
  if (station.vehicle === 'car') parts.push('Sạc ô tô')
  else if (station.vehicle === 'bike') parts.push('Sạc xe máy')
  else if (station.vehicle === 'all') parts.push('Ô tô & xe máy')
  if (station.is24h) parts.push('Mở 24/7')
  parts.push('chưa có số trụ, kW')
  return parts.join(' · ')
}

import type { ConnectorStatus, Pillar, PillarStatus } from '../types'

export const PILLAR_STATUS_LABEL: Record<PillarStatus, string> = {
  available: 'Sẵn sàng',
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

export function pillarLabel(pillar: Pillar): string {
  const parts = []
  if (pillar.current) parts.push(pillar.current)
  if (pillar.power) parts.push(`${pillar.power} kW`)
  return parts.join(' ') || 'Trụ sạc'
}

export function availableCount(pillars: Pillar[]): number {
  return pillars.filter((p) => p.status === 'available').length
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

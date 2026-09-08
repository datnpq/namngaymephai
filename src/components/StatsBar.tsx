import type { Station } from '../types'

interface StatsBarProps {
  stations: Station[]
}

export function StatsBar({ stations }: StatsBarProps) {
  const totalChargers = stations.reduce((sum, s) => sum + s.chargers, 0)
  const active = stations.filter((s) => s.status === 'Đang hoạt động').length

  const items = [
    { value: stations.length, label: 'Trạm sạc' },
    { value: totalChargers, label: 'Điểm sạc' },
    { value: active, label: 'Đang hoạt động' }
  ]

  return (
    <div className="stats-bar">
      {items.map((item, i) => (
        <div className="stats-bar__item" key={i}>
          <strong>{item.value}</strong>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  )
}

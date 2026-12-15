import type { AppMode, Place, Station } from '../types'
import { isStationAvailable, stationMaxPower } from '../utils/pillars'
import { useCountUp } from '../hooks/useCountUp'

function StatValue({ value }: { value: number | string }) {
  const shown = useCountUp(typeof value === 'number' ? value : 0)
  return <strong>{typeof value === 'number' ? shown.toLocaleString('vi-VN') : value}</strong>
}

interface StatsBarProps {
  mode: AppMode
  stations: Station[]
  places: Place[]
}

export function StatsBar({ mode, stations, places }: StatsBarProps) {
  let items: { value: number | string; label: string }[]

  if (mode === 'stations') {
    const withPower = stations.filter(stationMaxPower).length
    const unknown = stations.length > 0 && stations.every(s => s.status === 'Chưa rõ')
    const active = stations.filter((s) => s.status === 'Đang hoạt động').length
    const readyStations = stations.filter(isStationAvailable).length
    items = [
      { value: stations.length, label: 'Trạm sạc' },
      { value: unknown ? '—' : active, label: 'Hoạt động' },
      { value: readyStations, label: 'Trống lúc ghi nhận' },
      { value: withPower, label: 'Có số kW' }
    ]
  } else {
    const nearStation = places.filter((p) => p.nearStationId).length
    const withHours = places.filter((p) => p.openHours).length
    const provinces = new Set(places.map((p) => p.province).filter(Boolean)).size
    items = [
      { value: places.length, label: mode === 'cafes' ? 'Quán cafe' : 'Quán ăn' },
      { value: nearStation, label: 'Gần trạm sạc' },
      { value: provinces, label: 'Tỉnh / TP' },
      { value: withHours, label: 'Có giờ mở' }
    ]
  }

  return (
    <div className="stats-bar">
      {items.map((item, i) => (
        <div className="stats-bar__item" key={i}>
          <StatValue value={item.value} />
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  )
}

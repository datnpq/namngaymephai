import { tr, locale, language } from '../i18n'
import type { AppMode, Place, Station } from '../types'
import { stationMaxPower } from '../utils/pillars'
import { useCountUp } from '../hooks/useCountUp'

function StatValue({ value }: { value: number | string }) {
  const shown = useCountUp(typeof value === 'number' ? value : 0)
  return <strong>{tr(typeof value === 'number' ? shown.toLocaleString(locale) : value)}</strong>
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
    const networks = new Set(stations.map(s => s.brand).filter(b => b && b !== 'Khác')).size
    const provinces = new Set(stations.map(s => s.province).filter(Boolean)).size
    items = [
      { value: stations.length, label: 'Trạm sạc' },
      { value: networks, label: 'Mạng sạc' },
      { value: provinces, label: 'Tỉnh / TP' },
      { value: withPower, label: 'Có công suất' }
    ]
  } else {
    const nearStation = places.filter((p) => p.nearStationId).length
    const withHours = places.filter((p) => p.openHours).length
    const provinces = new Set(places.map((p) => p.province).filter(Boolean)).size
    items = [
      { value: places.length, label: mode === 'camping' ? 'Dã ngoại' : mode === 'fuel' ? 'Cây xăng' : mode === 'swap' ? 'Đổi pin' : mode === 'cafes' ? 'Quán cafe' : 'Quán ăn' },
      { value: nearStation, label: 'Gần trạm sạc' },
      { value: provinces, label: 'Tỉnh / TP' },
      ...(mode === 'camping' ? [{value: places.filter(p => p.campFacts).length, label:'Có góp ý'}] : mode === 'swap' ? [] : [{ value: withHours, label: 'Có giờ mở' }])
    ]
  }

  return (
    <div className="stats-bar">
      {items.map((item, i) => (
        <div className="stats-bar__item" key={i}>
          <StatValue value={item.value} />
          <span>{language === 'en' && i === 0
            ? {stations:'Stations', swap:'Swap sites', fuel:'Fuel stops', camping:'Outdoor sites', cafes:'Cafés', food:'Places to eat'}[mode]
            : tr(item.label)}</span>
        </div>
      ))}
    </div>
  )
}

import { tr } from '../i18n'
import { useEffect, useMemo, useState } from 'react'
import { BedDouble, Car, Coffee, ExternalLink, Fuel, Store, Utensils, BatteryPlus } from 'lucide-react'
import { track } from '../analytics'
import { fetchPlaces, nearbyPlaces } from '../data/places'
import { directionsUrl, nearbyPlaceSearchUrl } from '../utils/directions'
import { formatKm } from '../utils/distance'
import type { AppMode, Place, Station } from '../types'

const local = [
  ['food', 'Ăn uống', Utensils], ['cafes', 'Cà phê', Coffee],
  ['fuel', 'Cây xăng', Fuel], ['swap', 'Đổi pin', BatteryPlus]
] as const
const maps = [
  ['Nhà hàng', Utensils], ['Khách sạn', BedDouble], ['Trạm xăng', Fuel],
  ['Bãi đỗ xe', Car], ['Cà phê', Coffee], ['Cửa hàng tiện lợi', Store]
] as const
type Mode = Exclude<AppMode, 'stations'>

export function NearbyLinks({ origin }: { origin: Station | Place }) {
  return <section className="around">
    <h3>{tr("Khám phá xung quanh")}</h3>
    <p>{tr("Tìm trên Google Maps quanh địa điểm này")} <ExternalLink size={12} /></p>
    <div className="around-links">
      {maps.map(([label, Icon]) => <a key={label} href={nearbyPlaceSearchUrl(origin, label)}
        target="_blank" rel="noopener noreferrer" onClick={() => track('nearby_maps', { category: label })}>
        <Icon size={15} />{tr(label)}
      </a>)}
    </div>
  </section>
}

export function ExploreNearby({ station, onOpenPlace }: {
  station: Station; onOpenPlace?: (mode: Mode, id: string) => void
}) {
  const [tab, setTab] = useState<Mode>('food')
  const [radius, setRadius] = useState(0.8)
  const [data, setData] = useState<Partial<Record<Mode, Place[]>>>({})
  const places = data[tab]
  useEffect(() => {
    if (places) return
    let active = true
    fetchPlaces(tab).then(result => {
      if (active) setData(prev => ({ ...prev, [tab]: result.places }))
    })
    return () => { active = false }
  }, [tab, places])
  const nearby = useMemo(() => nearbyPlaces(station, places ?? [], radius, 5), [station, places, radius])
  return <div className="detail-nearby">
    <NearbyLinks origin={station} />
    <section className="around">
      <h3>{tr("Gần trạm trên bản đồ này")}</h3>
      <div className="around-tabs">
        {local.map(([mode, label, Icon]) => <button type="button" key={mode} aria-pressed={mode === tab}
          onClick={() => { setTab(mode); track('nearby_' + mode) }}>
          <Icon size={15} />{tr(label)}
        </button>)}
      </div>
      <div className="around-range" role="group" aria-label={tr("Bán kính quanh trạm")}>
        {[0.8, 2, 5].map(km => <button type="button" key={km} aria-pressed={km === radius}
          onClick={() => { setRadius(km); track('nearby_radius', { radius_km: km }) }}>{tr(formatKm(km))}</button>)}
      </div>
      <p role="status">{tr(!places ? 'Đang tải địa điểm…' : !places.length ? 'Chưa tải được danh sách địa điểm.'
        : !nearby.length ? 'Bản đồ này chưa ghi nhận điểm phù hợp trong ' + formatKm(radius) +
          (radius < 5 ? '. Thử tăng bán kính hoặc tìm trên Google Maps.' : '. Thử tìm trên Google Maps.')
        : 'Khoảng cách đường thẳng từ trạm · Tối đa 5 điểm gần nhất')}</p>
      {places?.length === 0 && <button onClick={() => setData({})}>{tr("Tải lại")}</button>}
      <ul className="detail-nearby__list">
        {nearby.map(({place, distanceKm}) => <li className="detail-nearby__item" key={place.id}>
          <div className="detail-nearby__item-head"><strong>{place.name}</strong><span>{tr(formatKm(distanceKm))}</span></div>
          <p className="detail-nearby__item-meta">{[place.brand, tr(place.openHours), place.address || place.province].filter(Boolean).join(' · ')}</p>
          <div className="detail-nearby__item-links">
            {onOpenPlace && <button className="detail-nearby__switch" onClick={() => onOpenPlace(tab, place.id)}>{tr("Xem")}</button>}
            <a className="detail-nearby__go" href={directionsUrl(place)} target="_blank" rel="noopener noreferrer">{tr("Chỉ đường")}</a>
          </div>
        </li>)}
      </ul>
    </section>
  </div>
}

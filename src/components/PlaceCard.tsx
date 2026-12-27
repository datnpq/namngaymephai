import { tr, placeName } from '../i18n'
import { pilot } from '../community/pilot'
import { PlacePhoto, Verified } from './Business'
import { SpotArt } from './SpotArt'
import { Clock, Tent, BatteryPlus, Fuel, Coffee, Navigation, Utensils, Zap } from 'lucide-react'
import type { Place } from '../types'
import { directionsUrl } from '../utils/directions'
import { formatKm } from '../utils/distance'

interface PlaceCardProps {
  place: Place
  distanceKm?: number
  selected: boolean
  onClick: () => void
}

export function PlaceCard({ place, distanceKm, selected, onClick }: PlaceCardProps) {
  const isCafe = place.kind === 'cafe'
  const camping = place.kind === 'camping'
  const energy = camping || place.kind === 'fuel' || place.kind === 'swap'
  const Icon = camping ? Tent : place.kind === 'fuel' ? Fuel : place.kind === 'swap' ? BatteryPlus : isCafe ? Coffee : Utensils
  const kindLabel = camping ? place.tags?.[0] : place.kind === 'fuel' ? 'Cây xăng' : place.kind === 'swap' ? 'Đổi pin' : isCafe ? 'Cà phê' : place.kind === 'fast_food' ? 'Ăn nhanh' : 'Quán ăn'

  return (
    <article className={`station-card ${selected ? 'station-card--selected' : ''}`}>
      <button
        type="button"
        className="station-card__trigger"
        onClick={onClick}
        aria-pressed={selected}
        aria-label={`${tr('Chọn')} ${placeName(place)}`}
      />
      <div className="station-card__brand-row">
        <span className={`badge ${energy ? 'badge--active' : isCafe ? 'badge--cafe' : 'badge--food'}`}>
          <Icon size={13} aria-hidden="true" />
          <span>{tr(kindLabel)}</span>
        </span>
        {place.brand && place.brand !== place.name && <span className="station-card__code">{place.brand}</span>}
        {distanceKm !== undefined && (
          <span className="station-card__distance">{tr(formatKm(distanceKm))}</span>
        )}
      </div>

      {!energy && (pilot.has(place.id) ? <PlacePhoto place={place} /> : <SpotArt spot={place} />)}
      <h3 className="station-card__name">{placeName(place)} {place.business && <Verified />}</h3>

      {(place.address || energy) && <p className="station-card__address">
        {place.address || [place.province, place.lat.toFixed(5) + ', ' + place.lng.toFixed(5)].filter(Boolean).join(' · ')}
      </p>}

      {camping && <p className="camp-warning">{tr(place.noTent ? 'Nguồn ghi không cho dựng lều' :
        place.tags?.includes('Picnic') ? 'Dã ngoại ban ngày' :
        place.campFacts ? place.campFacts.reports + ' người góp thông tin · Xem điều kiện' : 'Qua đêm chưa xác minh')}</p>}
      {!camping && (place.openHours || place.nearStationKm !== undefined) && (
        <p className="station-card__pillars">
          {place.openHours ? (
            <>
              <Clock size={13} strokeWidth={2.2} aria-hidden="true" />
              <span>{tr(place.openHours)}</span>
            </>
          ) : (
            <>
              <Zap size={13} strokeWidth={2.2} aria-hidden="true" />
              <span>{tr("Cách trạm sạc")} {tr(formatKm(place.nearStationKm ?? 0))}</span>
            </>
          )}
        </p>
      )}

      <div className="station-card__meta">
        {place.nearStationKm != null && (
          <span className="badge badge--active">{tr("⚡ Gần trạm (")}{tr(formatKm(place.nearStationKm))})</span>
        )}
        {place.kind !== 'swap' && (place.tags ?? []).slice(camping ? 1 : 0, camping ? 3 : 2).map((tag) => (
          <span className="badge badge--neutral" key={tag}>
            {tr(tag)}
          </span>
        ))}
        <a
          className="station-card__directions"
          href={directionsUrl(place)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Navigation size={13} strokeWidth={2.2} aria-hidden="true" />
          {tr("Chỉ đường")}
        </a>
      </div>
    </article>
  )
}

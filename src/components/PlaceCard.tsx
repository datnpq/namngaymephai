import { SpotArt } from './SpotArt'
import { Clock, BatteryPlus, Fuel, Coffee, Navigation, Utensils, Zap } from 'lucide-react'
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
  const energy = place.kind === 'fuel' || place.kind === 'swap'
  const Icon = place.kind === 'fuel' ? Fuel : place.kind === 'swap' ? BatteryPlus : isCafe ? Coffee : Utensils
  const kindLabel = place.kind === 'fuel' ? 'Cây xăng' : place.kind === 'swap' ? 'Đổi pin' : isCafe ? 'Cà phê' : place.kind === 'fast_food' ? 'Ăn nhanh' : 'Quán ăn'

  return (
    <article className={`station-card ${selected ? 'station-card--selected' : ''}`}>
      <button
        type="button"
        className="station-card__trigger"
        onClick={onClick}
        aria-pressed={selected}
        aria-label={`Chọn ${place.name}`}
      />
      <div className="station-card__brand-row">
        <span className={`badge ${energy ? 'badge--active' : isCafe ? 'badge--cafe' : 'badge--food'}`}>
          <Icon size={13} aria-hidden="true" />
          <span>{kindLabel}</span>
        </span>
        {place.brand && place.brand !== place.name && <span className="station-card__code">{place.brand}</span>}
        {distanceKm !== undefined && (
          <span className="station-card__distance">{formatKm(distanceKm)}</span>
        )}
      </div>

      {!energy && <SpotArt spot={place} />}
      <h3 className="station-card__name">{place.name}</h3>

      {(place.address || energy) && <p className="station-card__address">
        {place.address || [place.province, place.lat.toFixed(5) + ', ' + place.lng.toFixed(5)].filter(Boolean).join(' · ')}
      </p>}

      {(place.openHours || place.nearStationKm !== undefined) && (
        <p className="station-card__pillars">
          {place.openHours ? (
            <>
              <Clock size={13} strokeWidth={2.2} aria-hidden="true" />
              <span>{place.openHours}</span>
            </>
          ) : (
            <>
              <Zap size={13} strokeWidth={2.2} aria-hidden="true" />
              <span>Cách trạm sạc {formatKm(place.nearStationKm ?? 0)}</span>
            </>
          )}
        </p>
      )}

      <div className="station-card__meta">
        {place.nearStationKm != null && (
          <span className="badge badge--active">⚡ Gần trạm ({formatKm(place.nearStationKm)})</span>
        )}
        {place.kind !== 'swap' && (place.tags ?? []).slice(0, 2).map((tag) => (
          <span className="badge badge--neutral" key={tag}>
            {tag}
          </span>
        ))}
        <a
          className="station-card__directions"
          href={directionsUrl(place)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Navigation size={13} strokeWidth={2.2} aria-hidden="true" />
          Chỉ đường
        </a>
      </div>
    </article>
  )
}

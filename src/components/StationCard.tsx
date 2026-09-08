import { Navigation, PlugZap } from 'lucide-react'
import type { Station } from '../types'
import { directionsUrl } from '../utils/directions'
import { formatKm } from '../utils/distance'
import { availableCount, pillarSummary } from '../utils/pillars'

interface StationCardProps {
  station: Station
  distanceKm?: number
  selected: boolean
  onClick: () => void
}

export function StationCard({ station, distanceKm, selected, onClick }: StationCardProps) {
  const active = station.status === 'Đang hoạt động'

  return (
    <article
      className={`station-card ${selected ? 'station-card--selected' : ''}`}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick()
        }
      }}
      tabIndex={0}
      role="button"
      aria-pressed={selected}
    >
      <header className="station-card__header">
        <h3 className="station-card__name">{station.name}</h3>
        {distanceKm !== undefined && (
          <span className="station-card__distance">{formatKm(distanceKm)}</span>
        )}
      </header>
      {station.address && <p className="station-card__address">{station.address}</p>}
      {station.pillars.length > 0 ? (
        <p className="station-card__pillars">
          <PlugZap size={14} strokeWidth={2.2} aria-hidden="true" />
          <span>
            {pillarSummary(station.pillars)}
            <span className="station-card__availability">
              {' '}
              · {availableCount(station.pillars)}/{station.pillars.length} sẵn sàng
            </span>
          </span>
        </p>
      ) : (
        <p className="station-card__pillars station-card__pillars--muted">
          <PlugZap size={14} strokeWidth={2.2} aria-hidden="true" />
          <span>{station.chargers} điểm sạc — chưa có chi tiết trụ</span>
        </p>
      )}
      <div className="station-card__meta">
        <span className="badge badge--owner">{station.brand}</span>
        <span className={`badge ${active ? 'badge--active' : 'badge--paused'}`}>
          {station.status}
        </span>
        <span className="badge badge--neutral">{station.type}</span>
        <a
          className="station-card__directions"
          href={directionsUrl(station)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
        >
          <Navigation size={13} strokeWidth={2.2} aria-hidden="true" />
          Chỉ đường
        </a>
      </div>
    </article>
  )
}

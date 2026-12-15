import { SpotArt } from './SpotArt'
import { isVetcPartner } from '../utils/networks'
import { SaveStation } from './SaveStation'
import { Navigation, PlugZap } from 'lucide-react'
import type { Station } from '../types'
import { directionsUrl } from '../utils/directions'
import { formatKm } from '../utils/distance'
import { knownChargeFacts, pillarSummary, stationStats } from '../utils/pillars'
import { formatCommunityFact } from '../community/rules'
import { BrandBadge } from './BrandBadge'

interface StationCardProps {
  station: Station
  saved: boolean
  onToggleSaved: () => void
  distanceKm?: number
  selected: boolean
  onClick: () => void
}

export function StationCard({
  saved,
  onToggleSaved,
  station,
  distanceKm,
  selected,
  onClick
}: StationCardProps) {
  const active = station.status === 'Đang hoạt động'
  const stats = stationStats(station)
  const recorded = station.observedOn || station.updatedAt
  const date = recorded ? new Date(recorded).toLocaleDateString('vi-VN') : 'Ghi nhận'
  const showOwner = station.owner && station.owner !== 'Chưa rõ' && station.owner !== station.brand

  let availabilityText = ''
  let availabilityTone = 'muted'
  if (station.status === 'Tạm dừng') {
    availabilityText = ''
    availabilityTone = 'paused'
  } else if (stats.totalPillars > 0) {
    if (stats.availablePillars > 0) {
      const conn =
        stats.totalConnectors > 0 ? ` (${stats.availableConnectors}/${stats.totalConnectors} cổng)` : ''
      availabilityText = `${stats.availablePillars}/${stats.totalPillars} trụ trống${conn}`
      availabilityTone = 'ok'
    } else if (stats.busyPillars > 0) {
      availabilityText = `Đang sạc (${stats.busyPillars} trụ bận)`
      availabilityTone = 'busy'
    } else if (stats.faultedPillars > 0) {
      availabilityText = 'Trụ đang lỗi'
      availabilityTone = 'faulted'
    } else {
      availabilityText = stats.unavailablePillars === stats.totalPillars ? 'Không khả dụng' : ''
      availabilityTone = 'muted'
    }
  } else if (station.availability === 'available') {
    availabilityText = 'Sẵn sàng'
    availabilityTone = 'ok'
  } else if (station.availability === 'busy') {
    availabilityText = 'Đang kín chỗ'
    availabilityTone = 'busy'
  }

  return (
    <article className={`station-card ${selected ? 'station-card--selected' : ''}`}>
      <button
        type="button"
        className="station-card__trigger"
        onClick={onClick}
        aria-pressed={selected}
        aria-label={`Chọn trạm ${station.name}`}
      />
      <div className="station-card__brand-row">
        <BrandBadge brand={station.brand === 'Khác' && station.venueBrand ? 'Chưa rõ mạng' : station.brand} size="sm" />
        {station.code && <span className="station-card__code">{station.code}</span>}
        {station.vehicle === 'car' && <span className="station-card__code">Ô tô</span>}
        {station.vehicle === 'bike' && <span className="station-card__code">Xe máy</span>}
        {station.vehicle === 'all' && <span className="station-card__code">Ô tô &amp; Xe máy</span>}
        {distanceKm !== undefined && (
          <span className="station-card__distance">{formatKm(distanceKm)}</span>
        )}
        <SaveStation name={station.name} saved={saved} onToggle={onToggleSaved} />
      </div>

      <SpotArt spot={station} />
      <h3 className="station-card__name">{station.name}</h3>

      {(station.address || station.province) && (
        <p className="station-card__address">{station.address || station.province}</p>
      )}
      {(station.venueBrand || isVetcPartner(station.brand)) && (
        <p className="station-card__owner">
          {[station.venueBrand && 'Điểm đặt · ' + station.venueBrand, isVetcPartner(station.brand) && 'Mạng đối tác VETC'].filter(Boolean).join(' · ')}
        </p>
      )}
      {showOwner && <p className="station-card__owner">Vận hành: {station.owner}</p>}

      {stats.totalPillars > 0 ? (
        <p className="station-card__pillars">
          <PlugZap size={14} strokeWidth={2.2} aria-hidden="true" />
          <span>
            {pillarSummary(station.pillars)}
            {availabilityText && (
              <span
                className={`station-card__availability station-card__availability--${availabilityTone}`}
              >
                {' '}
                · {date}: {availabilityText}
              </span>
            )}
          </span>
        </p>
      ) : (
        <p className="station-card__pillars station-card__pillars--muted">
          <PlugZap size={14} strokeWidth={2.2} aria-hidden="true" />
          <span>
            {station.community
              ? `${formatCommunityFact(station.community)} · ${station.community.confirmed ? 'cộng đồng xác nhận' : 'cộng đồng báo'}`
              : station.powerLabel ||
                (station.maxPowerKw ? station.maxPowerKw + ' kW' : station.current) ||
                (station.chargers ? `${station.chargers} điểm sạc` : knownChargeFacts(station))}
            {availabilityText && (
              <span
                className={`station-card__availability station-card__availability--${availabilityTone}`}
              >
                {' '}
                · {date}: {availabilityText}
              </span>
            )}
          </span>
        </p>
      )}

      <div className="station-card__meta">
        <span
          className={`badge ${active ? 'badge--active' : station.status === 'Tạm dừng' ? 'badge--paused' : 'badge--neutral'}`}
        >
          {station.status === 'Chưa rõ' ? 'Chưa rõ trạng thái' : station.status}
        </span>
        <span className="badge badge--neutral">
          {station.type === 'Chưa rõ' ? 'Chưa rõ quyền vào' : station.type}
        </span>
        {station.is24h && <span className="badge badge--neutral">24/7</span>}
        <a
          className="station-card__directions"
          href={directionsUrl(station)}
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

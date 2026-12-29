import { tr } from '../i18n'
import { SpotArt } from './SpotArt'
import { isVetcPartner } from '../utils/networks'
import { VETC_LOGO } from '../utils/brands'
import { SaveStation } from './SaveStation'
import { Navigation, PlugZap } from 'lucide-react'
import type { Station } from '../types'
import { stationDirectionsUrl } from '../utils/directions'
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
  const stats = stationStats(station)
  const showOwner = station.owner && station.owner !== 'Chưa rõ' && station.owner !== station.brand

  return (
    <article className={`station-card ${selected ? 'station-card--selected' : ''}`}>
      <button
        type="button"
        className="station-card__trigger"
        onClick={onClick}
        aria-pressed={selected}
        aria-label={`${tr('Chọn trạm')} ${station.name}`}
      />
      <div className="station-card__brand-row">
        <BrandBadge brand={station.brand === 'Khác' && station.venueBrand ? 'Chưa rõ mạng' : station.brand} size="sm" />
        {station.code && <span className="station-card__code">{station.code}</span>}
        {station.vehicle === 'car' && <span className="station-card__code">{tr("Ô tô")}</span>}
        {station.vehicle === 'bike' && <span className="station-card__code">{tr("Xe máy")}</span>}
        {station.vehicle === 'all' && <span className="station-card__code">{tr("Ô tô & Xe máy")}</span>}
        {distanceKm !== undefined && (
          <span className="station-card__distance">{tr(formatKm(distanceKm))}</span>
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
          {station.venueBrand && tr('Điểm đặt · ') + station.venueBrand}
          {station.venueBrand && isVetcPartner(station.brand) && ' · '}
          {isVetcPartner(station.brand) && <><img className="vetc-logo" src={VETC_LOGO} alt="" /> {tr("Mạng đối tác VETC")}</>}
        </p>
      )}
      {showOwner && <p className="station-card__owner">{tr("Vận hành:")} {station.owner}</p>}

      {stats.totalPillars > 0 ? (
        <p className="station-card__pillars">
          <PlugZap size={14} strokeWidth={2.2} aria-hidden="true" />
          <span>
            {tr(pillarSummary(station.pillars))}
            {' · '}{tr(stats.totalPillars + ' trụ')}
          </span>
        </p>
      ) : (
        <p className="station-card__pillars station-card__pillars--muted">
          <PlugZap size={14} strokeWidth={2.2} aria-hidden="true" />
          <span>
            {tr(station.community && !stats.maxPowerKw
              ? `${formatCommunityFact(station.community)} · ${station.community.confirmed ? 'cộng đồng xác nhận' : 'cộng đồng báo'}`
              : station.powerLabel ||
                (station.maxPowerKw ? [station.current, station.maxPowerKw + ' kW'].filter(Boolean).join(' ') : station.current) ||
                (station.chargers ? `${station.chargers} điểm sạc` : knownChargeFacts(station)))}
          </span>
        </p>
      )}

      <div className="station-card__meta">
        {station.status === 'Tạm dừng' && <span className="badge badge--paused">{tr("Tạm dừng")}</span>}
        <span className="badge badge--neutral">
          {tr(station.access === 'internal' ? 'Nội khu' : station.type === 'Chưa rõ' ? 'Chưa rõ quyền vào' : station.type)}
        </span>
        {station.contributed && <span className="badge badge--community">{tr("Cộng đồng góp")}</span>}
        {station.is24h && <span className="badge badge--neutral">24/7</span>}
        <a
          className="station-card__directions"
          href={stationDirectionsUrl(station)}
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

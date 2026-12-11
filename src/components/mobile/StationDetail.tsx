import { useState } from 'react'
import { ArrowLeft, Check, MapPin, Navigation, PlugZap, Share2 } from 'lucide-react'
import type { Station } from '../../types'
import { directionsUrl } from '../../utils/directions'
import { formatKm } from '../../utils/distance'
import { shareStation } from '../../utils/share'
import {
  availableCount,
  CONNECTOR_STATUS_LABEL,
  PILLAR_STATUS_LABEL,
  pillarLabel
} from '../../utils/pillars'

interface StationDetailProps {
  station: Station
  distanceKm?: number
  onBack: () => void
}

export function StationDetail({ station, distanceKm, onBack }: StationDetailProps) {
  const active = station.status === 'Đang hoạt động'
  const pillars = station.pillars
  const [copied, setCopied] = useState(false)

  const handleShare = async () => {
    const result = await shareStation(station)
    if (result === 'copied') {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <div className="m-detail">
      <button type="button" className="m-detail__back" onClick={onBack}>
        <ArrowLeft size={16} strokeWidth={2.2} aria-hidden="true" />
        Danh sách
      </button>

      <h2 className="m-detail__name">{station.name}</h2>
      {station.address && (
        <p className="m-detail__address">
          <MapPin size={14} strokeWidth={2.2} aria-hidden="true" />
          {station.address}
        </p>
      )}

      <div className="m-detail__meta">
        <span className="badge badge--owner">{station.brand}</span>
        <span className={`badge ${active ? 'badge--active' : 'badge--paused'}`}>
          {station.status}
        </span>
        <span className="badge badge--neutral">{station.type}</span>
        {distanceKm !== undefined && (
          <span className="badge badge--neutral">{formatKm(distanceKm)}</span>
        )}
      </div>

      <div className="m-detail__actions">
        <a
          className="m-detail__directions"
          href={directionsUrl(station)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Navigation size={16} strokeWidth={2.2} aria-hidden="true" />
          Chỉ đường tới trạm
        </a>
        <button
          type="button"
          className="m-detail__share"
          onClick={handleShare}
          aria-label="Chia sẻ trạm sạc"
        >
          {copied ? (
            <Check size={16} strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <Share2 size={16} strokeWidth={2.2} aria-hidden="true" />
          )}
          <span>{copied ? 'Đã chép' : 'Chia sẻ'}</span>
        </button>
      </div>

      {pillars.length > 0 ? (
        <>
          <h3 className="m-detail__section">
            <PlugZap size={15} strokeWidth={2.2} aria-hidden="true" />
            Trụ sạc ({availableCount(pillars)}/{pillars.length} sẵn sàng)
          </h3>
          <ul className="m-detail__pillars">
            {pillars.map((p, i) => {
              const detail = [p.vendor, p.model].filter(Boolean).join(' ')
              return (
                <li className="m-detail__pillar" key={i}>
                  <div className="m-detail__pillar-row">
                    <span className="m-detail__pillar-name">{p.name || `Trụ ${i + 1}`}</span>
                    <span className="m-detail__pillar-power">{pillarLabel(p)}</span>
                    <span className={`chip chip--${p.status}`}>{PILLAR_STATUS_LABEL[p.status]}</span>
                  </div>
                  {detail && <p className="m-detail__pillar-detail">{detail}</p>}
                  {p.connectors.length > 0 && (
                    <div className="popup__connectors">
                      {p.connectors.map((c) => (
                        <span className={`chip chip--${c.status}`} key={c.id}>
                          Cổng {c.id}: {CONNECTOR_STATUS_LABEL[c.status]}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <p className="m-detail__nopillars">
          ⚡ {station.chargers} điểm sạc — chưa có dữ liệu chi tiết trụ
        </p>
      )}
    </div>
  )
}

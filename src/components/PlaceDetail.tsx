import { tr, placeName } from '../i18n'
import { NearbyLinks } from './ExploreNearby'
import { EnergySource } from './EnergySource'
import { pilot } from '../community/pilot'
import { PlacePhoto } from './Business'
import { SpotArt } from './SpotArt'
import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Tent, BatteryPlus, Fuel, Coffee,
  Copy,
  MapPin,
  Navigation,
  Route,
  Share2,
  Utensils,
  X,
  Zap
} from 'lucide-react'
import type { Place, Station } from '../types'
import { nearestStationForPlace } from '../data/places'
import { directionsUrl } from '../utils/directions'
import { formatKm } from '../utils/distance'
import { formatRouteSummary, type RoutePreview } from '../utils/navigation'
import { sharePlace } from '../utils/share'
import { BrandBadge } from './BrandBadge'

interface PlaceDetailProps {
  communitySlot?: import('react').ReactNode
  place: Place
  stations: Station[]
  distanceKm?: number
  canPreviewRoute?: boolean
  routePreview?: RoutePreview | null
  routeLoading?: boolean
  routeError?: string | null
  onPreviewRoute?: () => void
  onClearRoute?: () => void
  onBack: () => void
  onOpenStation: (stationId: string) => void
  onPrev?: () => void
  onNext?: () => void
  positionLabel?: string
}

export function PlaceDetail({
  place,
  communitySlot,
  stations,
  distanceKm,
  canPreviewRoute = false,
  routePreview = null,
  routeLoading = false,
  routeError = null,
  onPreviewRoute,
  onClearRoute,
  onBack,
  onOpenStation,
  onPrev,
  onNext,
  positionLabel
}: PlaceDetailProps) {
  const [copiedShare, setCopiedShare] = useState(false)
  const [copiedCoords, setCopiedCoords] = useState(false)

  useEffect(() => {
    setCopiedCoords(false)
    setCopiedShare(false)
  }, [place.id])

  const isCafe = place.kind === 'cafe'
  const camping = place.kind === 'camping'
  const energy = camping || place.kind === 'fuel' || place.kind === 'swap'
  const Icon = camping ? Tent : place.kind === 'fuel' ? Fuel : place.kind === 'swap' ? BatteryPlus : isCafe ? Coffee : Utensils
  const kindLabel = camping ? place.tags?.[0] : place.kind === 'fuel' ? 'Cây xăng' : place.kind === 'swap' ? 'Đổi pin' : isCafe ? 'Cà phê' : place.kind === 'fast_food' ? 'Ăn nhanh' : 'Quán ăn'
  const nearestStation = nearestStationForPlace(place, stations)
  const coordsText = `${place.lat.toFixed(6)}, ${place.lng.toFixed(6)}`

  const handleShare = async () => {
    const result = await sharePlace(place)
    if (result === 'copied') {
      setCopiedShare(true)
      setTimeout(() => setCopiedShare(false), 2000)
    }
  }

  const handleCopyCoords = async () => {
    try {
      await navigator.clipboard.writeText(coordsText)
      setCopiedCoords(true)
      setTimeout(() => setCopiedCoords(false), 2000)
    } catch {
      /* ignore clipboard errors */
    }
  }

  return (
    <div className="m-detail">
      <div className="m-detail__topbar">
        <button type="button" className="m-detail__back" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={2.2} aria-hidden="true" />
          {tr("Danh sách")}
        </button>
        {(onPrev || onNext) && (
          <div className="m-detail__pager">
            {positionLabel && <span className="m-detail__pos">{tr(positionLabel)}</span>}
            <button
              type="button"
              className="m-detail__nav-btn"
              onClick={onPrev}
              disabled={!onPrev}
              aria-label={tr("Quán trước")}
            >
              <ChevronLeft size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="m-detail__nav-btn"
              onClick={onNext}
              disabled={!onNext}
              aria-label={tr("Quán tiếp theo")}
            >
              <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="m-detail__meta">
        <span className={`badge ${energy ? 'badge--active' : isCafe ? 'badge--cafe' : 'badge--food'}`}>
          <Icon size={13} aria-hidden="true" />
          <span>{tr(kindLabel)}</span>
        </span>
        {place.brand && <span className="badge badge--code">{place.brand}</span>}
        {distanceKm !== undefined && (
          <span className="badge badge--distance">{tr(formatKm(distanceKm))}</span>
        )}
      </div>

      {!energy && (pilot.has(place.id) ? <PlacePhoto place={place} cover /> : <SpotArt spot={place} />)}
      <h2 className="m-detail__name">{placeName(place)}</h2>

      <EnergySource kind={place.kind} place={place} />
      {communitySlot}
      {!camping && <div className="detail-specs">
        <div className="detail-spec">
          <span className="detail-spec__label">{tr("Giờ mở cửa")}</span>
          <strong className="detail-spec__value detail-spec__value--sm">
            {tr(place.openHours || 'Chưa cập nhật')}
          </strong>
          <span className="detail-spec__sub">
            {tr(place.business?.hours ? 'Chủ quán cập nhật' : place.tags?.includes('24/7') ? 'Mở xuyên đêm' : energy ? '' : 'Theo OpenStreetMap')}
          </span>
        </div>
        <div className="detail-spec">
          <span className="detail-spec__label">{tr("Khu vực")}</span>
          <strong className="detail-spec__value detail-spec__value--sm">
            {tr(place.district || place.province || 'Việt Nam')}
          </strong>
          <span className="detail-spec__sub">{tr(energy ? 'Việt Nam' : place.province || 'OpenStreetMap')}</span>
        </div>
      </div>}

      {place.kind !== 'swap' && (place.tags ?? []).length > 0 && (
        <div className="m-detail__breakdown">
          {place.tags?.map((tag) => (
            <span className="chip chip--power" key={tag}>
              {tr(tag)}
            </span>
          ))}
        </div>
      )}

      <div className="detail-location">
        <p className="m-detail__address">
          <MapPin size={15} strokeWidth={2.2} aria-hidden="true" />
          <span>{!place.address && energy ? tr('Chưa có địa chỉ đường, xem tọa độ bên dưới') : place.address || `${place.district ?? ''} ${place.province ?? ''}`.trim()}</span>
        </p>
        <div className="detail-location__coords">
          <span>GPS: {coordsText}</span>
          <button type="button" className="detail-location__copy" onClick={handleCopyCoords}>
            {copiedCoords ? (
              <>
                <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                {tr("Đã chép")}
              </>
            ) : (
              <>
                <Copy size={12} strokeWidth={2.2} aria-hidden="true" />
                {tr("Chép tọa độ")}
              </>
            )}
          </button>
        </div>
      </div>

      <div className="m-detail__actions">
        <a
          className="m-detail__directions"
          href={directionsUrl(place)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Navigation size={16} strokeWidth={2.2} aria-hidden="true" />
          {tr("Chỉ đường")}
        </a>
        {canPreviewRoute && onPreviewRoute && (
          <button
            type="button"
            className={`m-detail__route ${routePreview ? 'm-detail__route--active' : ''}`}
            onClick={routePreview && onClearRoute ? onClearRoute : onPreviewRoute}
            disabled={routeLoading}
            aria-label={tr(routePreview ? 'Ẩn tuyến' : 'Xem lộ trình trên bản đồ')}
            title={tr("Xem trước lộ trình trên bản đồ")}
          >
            <Route size={16} strokeWidth={2.2} aria-hidden="true" />
            <span>{tr(routeLoading ? 'Đang tìm…' : routePreview ? 'Ẩn tuyến' : 'Lộ trình')}</span>
          </button>
        )}
        <button
          type="button"
          className="m-detail__share"
          onClick={handleShare}
          aria-label={tr("Chia sẻ địa điểm")}
        >
          {copiedShare ? (
            <Check size={16} strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <Share2 size={16} strokeWidth={2.2} aria-hidden="true" />
          )}
          <span>{tr(copiedShare ? 'Đã chép' : 'Chia sẻ')}</span>
        </button>
      </div>

      {routePreview && (
        <div className="detail-route-card" role="status">
          <div className="detail-route-card__info">
            <Route size={15} strokeWidth={2.3} aria-hidden="true" />
            <strong>{tr(formatRouteSummary(routePreview.distanceMeters, routePreview.durationSeconds))}</strong>
            <span className="detail-route-card__via">
              {tr('qua')} {routePreview.provider === 'goong' ? 'Goong' : 'VietMap'}
            </span>
          </div>
          {onClearRoute && (
            <button
              type="button"
              className="detail-route-card__close"
              onClick={onClearRoute}
              aria-label={tr("Xóa tuyến đường")}
            >
              <X size={13} strokeWidth={2.4} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {routeError && <p className="detail-route-error" role="alert">{tr(routeError)}</p>}

      <NearbyLinks origin={place} />
      {nearestStation && (
        <div className="detail-nearby">
          <h3 className="m-detail__section detail-nearby__title">
            <Zap size={15} strokeWidth={2.2} aria-hidden="true" />
            {tr("Trạm sạc EV gần nhất")}
          </h3>
          <div className="detail-nearby__item">
            <div className="detail-nearby__item-head">
              <BrandBadge brand={nearestStation.station.brand} size="sm" />
              <span>{tr(formatKm(nearestStation.distanceKm))}</span>
            </div>
            <p className="detail-nearby__station-name">{nearestStation.station.name}</p>
            <p className="detail-nearby__item-meta">{nearestStation.station.address}</p>
            <div className="detail-nearby__item-foot">
              <span
                className={`badge ${
                  nearestStation.station.status === 'Đang hoạt động'
                    ? 'badge--active'
                    : nearestStation.station.status === 'Tạm dừng' ? 'badge--paused' : 'badge--neutral'
                }`}
              >
                {tr(nearestStation.station.status)}
              </span>
              <button
                type="button"
                className="detail-nearby__switch"
                onClick={() => onOpenStation(nearestStation.station.id)}
              >
                {tr("Xem trạm sạc →")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

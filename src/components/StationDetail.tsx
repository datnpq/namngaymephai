import { isVetcPartner } from '../utils/networks'
import { SaveStation } from './SaveStation'
import { useEffect, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Copy,
  MapPin,
  Navigation,
  Phone,
  PlugZap,
  Route,
  Share2,
  Store,
  Utensils,
  X
} from 'lucide-react'
import type { AppMode, Place, Station } from '../types'
import { nearbyPlaces } from '../data/places'
import { directionsUrl, nearbyPlaceSearchUrl } from '../utils/directions'
import { formatKm } from '../utils/distance'
import { formatRouteSummary, type RoutePreview } from '../utils/navigation'
import { shareStation } from '../utils/share'
import {
  CONNECTOR_STATUS_LABEL,
  formatConnectorType,
  PILLAR_STATUS_LABEL,
  pillarLabel,
  stationStats
} from '../utils/pillars'
import { BrandBadge } from './BrandBadge'

interface StationDetailProps {
  station: Station
  saved: boolean
  onToggleSaved: () => void
  cafes?: Place[]
  food?: Place[]
  distanceKm?: number
  datasetUpdatedAt?: string
  canPreviewRoute?: boolean
  routePreview?: RoutePreview | null
  routeLoading?: boolean
  routeError?: string | null
  onPreviewRoute?: () => void
  onClearRoute?: () => void
  onBack: () => void
  onOpenPlace?: (mode: Exclude<AppMode, 'stations'>, placeId: string) => void
  onPrev?: () => void
  onNext?: () => void
  positionLabel?: string
  /** Khối Cộng đồng (báo số trụ & kW), App truyền vào */
  communitySlot?: ReactNode
}

function formatDateTime(iso?: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

export function StationDetail({
  saved,
  onToggleSaved,
  station,
  cafes = [],
  food = [],
  distanceKm,
  datasetUpdatedAt,
  canPreviewRoute = false,
  routePreview = null,
  routeLoading = false,
  routeError = null,
  onPreviewRoute,
  onClearRoute,
  onBack,
  onOpenPlace,
  onPrev,
  onNext,
  positionLabel,
  communitySlot
}: StationDetailProps) {
  const active = station.status === 'Đang hoạt động'
  const pillars = station.pillars
  const stats = stationStats(station)
  const [copiedShare, setCopiedShare] = useState(false)
  const [copiedCoords, setCopiedCoords] = useState(false)
  const [imgFailed, setImgFailed] = useState(false)
  const [nearbyTab, setNearbyTab] = useState<'cafes' | 'food'>('cafes')

  useEffect(() => {
    setImgFailed(false)
    setCopiedCoords(false)
    setCopiedShare(false)
  }, [station.id])

  const handleShare = async () => {
    const result = await shareStation(station)
    if (result === 'copied') {
      setCopiedShare(true)
      setTimeout(() => setCopiedShare(false), 2000)
    }
  }

  const coordsText = `${station.lat.toFixed(6)}, ${station.lng.toFixed(6)}`
  const handleCopyCoords = async () => {
    try {
      await navigator.clipboard.writeText(coordsText)
      setCopiedCoords(true)
      setTimeout(() => setCopiedCoords(false), 2000)
    } catch {
      /* ignore clipboard failures */
    }
  }

  const landmarkNote =
    station.mapAddress &&
    station.mapAddress.trim() !== '' &&
    station.mapAddress.trim() !== station.address.trim()
      ? station.mapAddress
      : null

  const noPowerData = !stats.maxPowerKw && !stats.currents.length && !station.powerLabel && !station.chargers
  const fact = pillars.length === 0 ? station.community : undefined
  const powerValue = stats.maxPowerKw
    ? `${stats.maxPowerKw} kW`
    : fact ? `${fact.maxKw} kW` : noPowerData ? 'Chưa có số liệu' : 'Chưa rõ'
  const powerSub =
    stats.currents.length > 0
      ? stats.currents.join(' & ')
      : fact
        ? `${fact.pillars} trụ ${fact.current} · cộng đồng báo`
        : station.powerLabel || (station.chargers ? `${station.chargers} điểm sạc` : 'Nguồn chưa công bố trụ')

  const hasPillarStatus = pillars.some((p) => p.status !== 'unknown')
  const availabilityValue =
    station.status === 'Tạm dừng'
      ? 'Tạm dừng'
      : hasPillarStatus
        ? `${stats.availablePillars}/${stats.totalPillars} trụ`
        : station.availability === 'available'
          ? 'Sẵn sàng'
          : station.availability === 'busy'
            ? 'Kín chỗ'
            : 'Chưa rõ'
  const availabilitySub =
    station.status === 'Tạm dừng'
      ? 'Trạm không nhận sạc'
      : stats.totalConnectors > 0
        ? `${stats.availableConnectors}/${stats.totalConnectors} cổng sẵn sàng`
        : hasPillarStatus
          ? `${stats.availablePillars} trụ sẵn sàng`
          : station.vehicle === 'bike'
            ? 'Trạm sạc xe máy điện'
            : station.vehicle === 'car'
              ? 'Trạm sạc ô tô điện'
              : 'Chưa có trạng thái trực tiếp'

  const stationUpdatedLabel = formatDateTime(station.updatedAt) ?? formatDateTime(datasetUpdatedAt)

  return (
    <div className="m-detail">
      <div className="m-detail__topbar">
        <button type="button" className="m-detail__back" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={2.2} aria-hidden="true" />
          Danh sách
        </button>
        <SaveStation name={station.name} saved={saved} onToggle={onToggleSaved} />
        {(onPrev || onNext) && (
          <div className="m-detail__pager">
            {positionLabel && <span className="m-detail__pos">{positionLabel}</span>}
            <button
              type="button"
              className="m-detail__nav-btn"
              onClick={onPrev}
              disabled={!onPrev}
              aria-label="Trạm trước"
              title="Trạm trước"
            >
              <ChevronLeft size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="m-detail__nav-btn"
              onClick={onNext}
              disabled={!onNext}
              aria-label="Trạm tiếp theo"
              title="Trạm tiếp theo"
            >
              <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="m-detail__meta">
        <BrandBadge brand={station.brand === 'Khác' && station.venueBrand ? 'Chưa rõ mạng' : station.brand} size="md" />
        {station.code && <span className="badge badge--code">{station.code}</span>}
        <span
          className={`badge ${active ? 'badge--active' : station.status === 'Tạm dừng' ? 'badge--paused' : 'badge--neutral'}`}
        >
          {station.status}
        </span>
        <span className="badge badge--neutral">
          {station.type === 'Chưa rõ' ? 'Chưa rõ quyền vào' : station.type}
        </span>
        {station.vehicle === 'car' && <span className="badge badge--neutral">Ô tô điện</span>}
        {station.vehicle === 'bike' && <span className="badge badge--neutral">Xe máy điện</span>}
        {station.vehicle === 'all' && <span className="badge badge--neutral">Ô tô &amp; Xe máy</span>}
        {station.is24h && <span className="badge badge--neutral">24/7</span>}
        {station.parkingFee === false && <span className="badge badge--active">Miễn phí gửi xe</span>}
        {station.parkingFee === true && <span className="badge badge--neutral">Có phí gửi xe</span>}
        {distanceKm !== undefined && (
          <span className="badge badge--distance">{formatKm(distanceKm)}</span>
        )}
      </div>

      <h2 className="m-detail__name">{station.name}</h2>
      <div className="m-detail__actions">
        <a
          className="m-detail__directions"
          href={directionsUrl(station)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Navigation size={16} strokeWidth={2.2} aria-hidden="true" />
          Chỉ đường
        </a>
        {canPreviewRoute && onPreviewRoute && (
          <button
            type="button"
            className={`m-detail__route ${routePreview ? 'm-detail__route--active' : ''}`}
            onClick={routePreview && onClearRoute ? onClearRoute : onPreviewRoute}
            disabled={routeLoading}
            aria-label="Xem lộ trình trên bản đồ"
            title="Xem trước lộ trình trên bản đồ"
          >
            <Route size={16} strokeWidth={2.2} aria-hidden="true" />
            <span>{routeLoading ? 'Đang tìm…' : routePreview ? 'Ẩn tuyến' : 'Lộ trình'}</span>
          </button>
        )}
        {station.phone && (
          <a className="m-detail__call" href={`tel:${station.phone}`} aria-label="Gọi hỗ trợ trạm">
            <Phone size={16} strokeWidth={2.2} aria-hidden="true" />
            <span>Gọi</span>
          </a>
        )}
        <button
          type="button"
          className="m-detail__share"
          onClick={handleShare}
          aria-label={copiedShare ? 'Đã chép' : 'Chia sẻ trạm sạc'}
        >
          {copiedShare ? (
            <Check size={16} strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <Share2 size={16} strokeWidth={2.2} aria-hidden="true" />
          )}
          <span>{copiedShare ? 'Đã chép' : 'Chia sẻ'}</span>
        </button>
      </div>
      <p className="snapshot-note">
        {station.venueBrand && <><strong>Điểm đặt · {station.venueBrand}</strong> — Gọi trước để hỏi giờ và điều kiện vào sạc.<br /></>}
        {station.accessNote && <>{station.accessNote}<br /></>}
        {isVetcPartner(station.brand) && <>
          Mạng đối tác VETC. Kiểm tra trụ này trong <a href="https://vetc.com.vn/huong-dan-su-dung-tinh-nang-vetc-tram-sac-tren-ung-dung-vetc-n361.html" target="_blank" rel="noreferrer">ứng dụng VETC</a> trước khi đi.<br />
        </>}
        {station.source && (
          <a href={station.source} target="_blank" rel="noreferrer">
            {station.sourceLabel ?? station.brand}
          </a>
        )}
        {station.specsUrl && <a href={station.specsUrl} target="_blank" rel="noreferrer"> · Thông số</a>}
        {!station.source && station.id.startsWith('dl-') && 'DiLab · VinFast / © OpenStreetMap'}
        {station.observedOn && ` · ${new Date(station.observedOn).toLocaleDateString('vi-VN')}. `}
        Trạng thái có thể đã thay đổi. Kiểm tra với đơn vị vận hành trước khi đi.
      </p>

      {station.image && !imgFailed && (
        <div className="m-detail__photo">
          <img
            src={station.image}
            alt={`Ảnh trạm sạc ${station.name}`}
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        </div>
      )}

      <div className="detail-specs">
        <div className="detail-spec">
          <span className="detail-spec__label">Công suất tối đa</span>
          <strong className="detail-spec__value">{powerValue}</strong>
          <span className="detail-spec__sub">{powerSub}</span>
        </div>
        <div className="detail-spec">
          <span className="detail-spec__label">Lần ghi nhận</span>
          <strong className="detail-spec__value">{availabilityValue}</strong>
          <span className="detail-spec__sub">{availabilitySub}</span>
        </div>
        <div className="detail-spec">
          <span className="detail-spec__label">Đơn vị vận hành</span>
          <strong className="detail-spec__value detail-spec__value--sm">{station.owner}</strong>
          <span className="detail-spec__sub">{station.brand}</span>
        </div>
        <div className="detail-spec">
          <span className="detail-spec__label">{station.phone ? 'Hotline trạm' : 'Khu vực'}</span>
          {station.phone ? (
            <>
              <a className="detail-spec__phone" href={`tel:${station.phone}`}>
                {station.phone}
              </a>
              <span className="detail-spec__sub">{station.province || 'Việt Nam'}</span>
            </>
          ) : (
            <>
              <strong className="detail-spec__value detail-spec__value--sm">
                {station.province || 'Việt Nam'}
              </strong>
              <span className="detail-spec__sub">
                {station.type === 'Chưa rõ' ? 'Chưa rõ quyền vào' : station.type}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="detail-location">
        <p className="m-detail__address">
          <MapPin size={15} strokeWidth={2.2} aria-hidden="true" />
          <span>{station.address || station.province || 'Chưa có địa chỉ chi tiết'}</span>
        </p>
        {landmarkNote && <p className="detail-location__note">Ghi chú vị trí: {landmarkNote}</p>}
        <div className="detail-location__coords">
          <span>GPS: {coordsText}</span>
          <button type="button" className="detail-location__copy" onClick={handleCopyCoords}>
            {copiedCoords ? (
              <>
                <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                Đã chép
              </>
            ) : (
              <>
                <Copy size={12} strokeWidth={2.2} aria-hidden="true" />
                Chép tọa độ
              </>
            )}
          </button>
        </div>
      </div>

      {routePreview && (
        <div className="detail-route-card" role="status">
          <div className="detail-route-card__info">
            <Route size={15} strokeWidth={2.3} aria-hidden="true" />
            <strong>
              {formatRouteSummary(routePreview.distanceMeters, routePreview.durationSeconds)}
            </strong>
            <span className="detail-route-card__via">
              qua {routePreview.provider === 'goong' ? 'Goong' : 'VietMap'}
            </span>
          </div>
          {onClearRoute && (
            <button
              type="button"
              className="detail-route-card__close"
              onClick={onClearRoute}
              aria-label="Xóa tuyến đường"
            >
              <X size={13} strokeWidth={2.4} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {routeError && <p className="detail-route-error">{routeError}</p>}

      {pillars.length === 0 && communitySlot}

      {pillars.length > 0 ? (
        <>
          <div className="m-detail__section-row">
            <h3 className="m-detail__section">
              <PlugZap size={15} strokeWidth={2.2} aria-hidden="true" />
              Chi tiết trụ sạc ({pillars.length})
            </h3>
          </div>

          {station.status === 'Tạm dừng' && (
            <p className="m-detail__warning">
              <AlertTriangle size={14} strokeWidth={2.2} aria-hidden="true" />
              <span>Trạm đang tạm dừng — trạng thái trụ bên dưới chỉ mang tính tham khảo.</span>
            </p>
          )}

          {pillars.length > 1 && active && (
            <div className="m-detail__breakdown">
              {stats.availablePillars > 0 && (
                <span className="chip chip--available">{stats.availablePillars} Sẵn sàng</span>
              )}
              {stats.busyPillars > 0 && (
                <span className="chip chip--charging">{stats.busyPillars} Đang sạc</span>
              )}
              {stats.faultedPillars > 0 && (
                <span className="chip chip--faulted">{stats.faultedPillars} Lỗi</span>
              )}
              {stats.unavailablePillars > 0 && (
                <span className="chip chip--unavailable">{stats.unavailablePillars} Không khả dụng</span>
              )}
            </div>
          )}

          <ul className="m-detail__pillars">
            {pillars.map((p, i) => {
              const connectorTypeLabel = formatConnectorType(p.connectorType)
              const detail = [p.vendor, p.model, connectorTypeLabel].filter(Boolean).join(' · ')
              return (
                <li className="m-detail__pillar" key={i}>
                  <div className="m-detail__pillar-row">
                    <span className="m-detail__pillar-name">{p.name || `Trụ ${i + 1}`}</span>
                    <span
                      className={`m-detail__pillar-power ${
                        p.current === 'DC' ? 'm-detail__pillar-power--dc' : ''
                      }`}
                    >
                      {pillarLabel(p)}
                    </span>
                    <span className={`chip chip--${p.status}`}>{PILLAR_STATUS_LABEL[p.status]}</span>
                  </div>
                  {detail && <p className="m-detail__pillar-detail">{detail}</p>}
                  {p.errorCode && <p className="m-detail__pillar-error">Mã lỗi: {p.errorCode}</p>}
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
        <div className="m-detail__nopillars-box">
          <p className="m-detail__nopillars">Chưa có dữ liệu chi tiết từng trụ của {station.brand}.</p>
        </div>
      )}

      {stationUpdatedLabel && (
        <p className="m-detail__updated">
          {station.updatedAt ? 'Dữ liệu trạm' : 'Bản tổng hợp'} · {stationUpdatedLabel}
        </p>
      )}

      <div className="detail-nearby">
        <div className="detail-nearby__head">
          <h3 className="m-detail__section detail-nearby__title">
            <Coffee size={15} strokeWidth={2.2} aria-hidden="true" />
            Ngồi chờ sạc quanh trạm (≤ 800 m)
          </h3>
          {(cafes.length > 0 || food.length > 0) && (
            <div className="detail-nearby__tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={nearbyTab === 'cafes'}
                className={`detail-nearby__tab ${nearbyTab === 'cafes' ? 'detail-nearby__tab--active' : ''}`}
                onClick={() => setNearbyTab('cafes')}
              >
                Cà phê ({nearbyPlaces(station, cafes, 0.8, 12).length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={nearbyTab === 'food'}
                className={`detail-nearby__tab ${nearbyTab === 'food' ? 'detail-nearby__tab--active' : ''}`}
                onClick={() => setNearbyTab('food')}
              >
                Ăn uống ({nearbyPlaces(station, food, 0.8, 12).length})
              </button>
            </div>
          )}
        </div>
        {nearbyPlaces(station, nearbyTab === 'cafes' ? cafes : food, 0.8, 5).length > 0 && (
          <ul className="detail-nearby__list">
            {nearbyPlaces(station, nearbyTab === 'cafes' ? cafes : food, 0.8, 5).map(
              ({ place, distanceKm: dKm, walkMinutes }) => (
                <li className="detail-nearby__item" key={place.id}>
                  <div className="detail-nearby__item-head">
                    <strong>{place.name}</strong>
                    <span>
                      {formatKm(dKm)} · ~{walkMinutes} phút
                    </span>
                  </div>
                  {(place.brand || place.openHours || place.address) && (
                    <p className="detail-nearby__item-meta">
                      {[place.brand, place.openHours, place.address].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  <div className="detail-nearby__item-foot">
                    <div className="detail-nearby__chips">
                      {(place.tags ?? []).slice(0, 3).map((tag) => (
                        <span className="chip chip--power" key={tag}>
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className="detail-nearby__item-links">
                      {onOpenPlace && (
                        <button
                          type="button"
                          className="detail-nearby__switch"
                          onClick={() => onOpenPlace(nearbyTab, place.id)}
                        >
                          Xem
                        </button>
                      )}
                      <a
                        className="detail-nearby__go"
                        href={directionsUrl(place)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Tới quán
                      </a>
                    </div>
                  </div>
                </li>
              )
            )}
          </ul>
        )}
        <div className="detail-nearby__quick">
          <a
            className="detail-nearby__pill"
            href={nearbyPlaceSearchUrl(station, 'cafe')}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Coffee size={14} strokeWidth={2.2} aria-hidden="true" />
            <span>Tìm cà phê quanh trạm</span>
          </a>
          <a
            className="detail-nearby__pill"
            href={nearbyPlaceSearchUrl(station, 'quán ăn')}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Utensils size={14} strokeWidth={2.2} aria-hidden="true" />
            <span>Quán ăn</span>
          </a>
          <a
            className="detail-nearby__pill"
            href={nearbyPlaceSearchUrl(station, 'cửa hàng tiện lợi')}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Store size={14} strokeWidth={2.2} aria-hidden="true" />
            <span>Tiện lợi</span>
          </a>
        </div>
      </div>
    </div>
  )
}

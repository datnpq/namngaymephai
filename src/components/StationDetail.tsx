import { tr, locale } from '../i18n'
import { track } from '../analytics'
import { isVetcPartner } from '../utils/networks'
import { SaveStation } from './SaveStation'
import { useEffect, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  PlugZap,
  Route,
  Share2,
  Smartphone,
  X
} from 'lucide-react'
import type { AppMode, Station } from '../types'
import { ExploreNearby } from './ExploreNearby'
import { stationDirectionsUrl } from '../utils/directions'
import { formatKm } from '../utils/distance'
import { formatRouteSummary, type RoutePreview } from '../utils/navigation'
import { shareStation } from '../utils/share'
import { appsForStation, appStoreLinks } from '../utils/chargingApps'
import { getBrandMeta, VETC_LOGO } from '../utils/brands'
import {
  formatConnectorType,
  pillarLabel,
  stationStats
} from '../utils/pillars'
import { BrandBadge } from './BrandBadge'
import { CONTACT_URL, nativePlatform } from '../platform'

interface StationDetailProps {
  station: Station
  saved: boolean
  onToggleSaved: () => void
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
  onOpenChargingApps?: () => void
  onPrev?: () => void
  onNext?: () => void
  positionLabel?: string
  /** Khối Cộng đồng (báo số trụ & kW), App truyền vào */
  visitsSlot?: ReactNode
  communitySlot?: ReactNode
}

function formatDateTime(iso?: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString(locale, {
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
  onOpenChargingApps,
  onPrev,
  onNext,
  positionLabel,
  visitsSlot,
  communitySlot
}: StationDetailProps) {
  const pillars = station.pillars
  const stats = stationStats(station)
  const [copiedShare, setCopiedShare] = useState(false)
  const [copiedCoords, setCopiedCoords] = useState(false)
  const [imgFailed, setImgFailed] = useState(false)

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
      ? station.acPowerKw ? `DC ${stats.maxPowerKw} kW · AC ${station.acPowerKw} kW` : stats.currents.join(' & ')
      : fact
        ? `${tr(fact.pillars + ' trụ')} ${fact.current} · ${tr('cộng đồng báo')}`
        : station.powerLabel || (station.chargers ? `${station.chargers} điểm sạc` : 'Nguồn chưa công bố trụ')

  const stationUpdatedLabel = formatDateTime(station.updatedAt) ?? formatDateTime(datasetUpdatedAt)
  const stationApps = appsForStation(station.brand, station.vehicle)
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''

  return (
    <div className="m-detail">
      <div className="m-detail__topbar">
        <button type="button" className="m-detail__back" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={2.2} aria-hidden="true" />
          {tr("Danh sách")}
        </button>
        <SaveStation name={station.name} saved={saved} onToggle={onToggleSaved} />
        {(onPrev || onNext) && (
          <div className="m-detail__pager">
            {positionLabel && <span className="m-detail__pos">{tr(positionLabel)}</span>}
            <button
              type="button"
              className="m-detail__nav-btn"
              onClick={onPrev}
              disabled={!onPrev}
              aria-label={tr("Trạm trước")}
              title={tr("Trạm trước")}
            >
              <ChevronLeft size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="m-detail__nav-btn"
              onClick={onNext}
              disabled={!onNext}
              aria-label={tr("Trạm tiếp theo")}
              title={tr("Trạm tiếp theo")}
            >
              <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="m-detail__meta">
        <BrandBadge brand={station.brand === 'Khác' && station.venueBrand ? 'Chưa rõ mạng' : station.brand} size="md" />
        {station.code && <span className="badge badge--code">{station.code}</span>}
        {station.status === 'Tạm dừng' && <span className="badge badge--paused">{tr("Tạm dừng")}</span>}
        <span className="badge badge--neutral">
          {tr(station.access === 'internal' ? 'Nội khu' : station.type === 'Chưa rõ' ? 'Chưa rõ quyền vào' : station.type)}
        </span>
        {station.contributed && <span className="badge badge--community">{tr("Cộng đồng góp")}</span>}
        {station.vehicle === 'car' && <span className="badge badge--neutral">{tr("Ô tô điện")}</span>}
        {station.vehicle === 'bike' && <span className="badge badge--neutral">{tr("Xe máy điện")}</span>}
        {station.vehicle === 'all' && <span className="badge badge--neutral">{tr("Ô tô & Xe máy")}</span>}
        {station.is24h && <span className="badge badge--neutral">24/7</span>}
        {station.parkingFee === false && <span className="badge badge--active">{tr("Miễn phí gửi xe")}</span>}
        {station.parkingFee === true && <span className="badge badge--neutral">{tr("Có phí gửi xe")}</span>}
        {distanceKm !== undefined && (
          <span className="badge badge--distance">{tr(formatKm(distanceKm))}</span>
        )}
      </div>

      <h2 className="m-detail__name">{station.name}</h2>
      {station.pinSuspect && <p className="m-detail__pin-warning" role="note">{tr(station.accessNote)}</p>}
      <div className="m-detail__actions">
        <a
          className="m-detail__directions"
          href={stationDirectionsUrl(station)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Navigation size={16} strokeWidth={2.2} aria-hidden="true" />
          {tr("Chỉ đường")}
        </a>
        {canPreviewRoute && onPreviewRoute && !station.pinSuspect && (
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
        {station.phone && (
          <a className="m-detail__call" href={`tel:${station.phone}`} aria-label={tr("Gọi hỗ trợ trạm")}>
            <Phone size={16} strokeWidth={2.2} aria-hidden="true" />
            <span>{tr("Gọi")}</span>
          </a>
        )}
        <button
          type="button"
          className="m-detail__share"
          onClick={handleShare}
          aria-label={tr(copiedShare ? 'Đã chép' : 'Chia sẻ trạm sạc')}
        >
          {copiedShare ? (
            <Check size={16} strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <Share2 size={16} strokeWidth={2.2} aria-hidden="true" />
          )}
          <span>{tr(copiedShare ? 'Đã chép' : 'Chia sẻ')}</span>
        </button>
      </div>
      <p className="snapshot-note">
        {station.tramEvPorts && <>
          <strong>{tr("Cổng sạc tham khảo")}</strong> · {station.tramEvPorts}
          {station.tramEvUrl && <> · <a href={station.tramEvUrl} target="_blank" rel="noreferrer">{tr("Trạm EV")}</a></>}
          <br />
        </>}
        {station.venueBrand && <><strong>{tr("Điểm đặt ·")} {station.venueBrand}</strong> {tr("— Gọi trước để hỏi giờ và điều kiện vào sạc.")}<br /></>}
        {station.contributed && <>
          <strong>{tr("Trạm do cộng đồng góp")}</strong>{tr(", đã xem qua trước khi hiện nhưng chưa được nhà vận hành xác nhận. Kiểm tra trước khi đi.")}{' '}
          {tr("Thấy sai hoặc không phù hợp?")} <a href={CONTACT_URL} target="_blank" rel="noopener noreferrer">{tr("Báo trạm sai")}</a> {tr("(mã")} {station.id}).
        </>}
        {station.accessNote && !station.pinSuspect && <>{tr(station.accessNote)}<br /></>}
        {isVetcPartner(station.brand) && <>
          <img className="vetc-logo" src={VETC_LOGO} alt="" /> {tr("Mạng đối tác VETC. Kiểm tra trụ này trong")} <a href="https://vetc.com.vn/huong-dan-su-dung-tinh-nang-vetc-tram-sac-tren-ung-dung-vetc-n361.html" target="_blank" rel="noreferrer">{tr("ứng dụng VETC")}</a> {tr("trước khi đi.")}<br />
        </>}
        {station.source && (
          <a href={station.source} target="_blank" rel="noreferrer">
            {tr(station.sourceLabel ?? station.brand)}
          </a>
        )}
        {station.addressUrl && <a href={station.addressUrl} target="_blank" rel="noreferrer"> {tr("· Nguồn địa chỉ")}</a>}
        {station.specsUrl && <a href={station.specsUrl} target="_blank" rel="noreferrer"> {tr("· Thông số")}</a>}
        {!station.source && station.id.startsWith('dl-') && 'DiLab · VinFast / © OpenStreetMap'}
        {station.observedOn && ` · ${new Date(station.observedOn).toLocaleDateString(locale)}. `}
        {station.rvSpecs && <a href="https://renewablevietnam.com/evcharging/ev/" target="_blank" rel="noreferrer">{tr("Công suất tham khảo · Renewable Vietnam.")} </a>}
        {tr(!station.access && !station.venueBrand && 'Kiểm tra quyền vào và thông số trước khi đi.')}
      </p>

      {stationApps.length > 0 && (
        <div className="detail-apps">
          <div className="detail-apps__head">
            <span className="detail-apps__title">
              <Smartphone size={14} strokeWidth={2.3} aria-hidden="true" />
              {tr("Ứng dụng sạc tại trạm")}
            </span>
            {onOpenChargingApps && (
              <button
                type="button"
                className="detail-apps__all"
                onClick={onOpenChargingApps}
              >
                {tr("Tất cả app sạc →")}
              </button>
            )}
          </div>
          <div className="detail-apps__list">
            {stationApps.map((app) => {
              const meta = getBrandMeta(app.brand)
              const links = appStoreLinks(app, nativePlatform, ua)
              return (
                <div className="detail-apps__row" key={app.id}>
                  <img className="detail-apps__logo" src={meta.logo} alt="" aria-hidden="true" />
                  <div className="detail-apps__name">
                    <strong>{app.name}</strong>
                    {app.roaming && <span>{tr("Sạc liên mạng VETC")}</span>}
                  </div>
                  <div className="detail-apps__links">
                    {links.map((l) => (
                      <a
                        key={l.store}
                        className="apps-store-btn"
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => track('click_outbound', { item_id: app.id })}
                      >
                        <span>{tr(l.label)}</span>
                        <ExternalLink size={11} strokeWidth={2.3} aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {station.image && !imgFailed && (
        <div className="m-detail__photo">
          <img
            src={station.image}
            alt={`${tr('Ảnh trạm sạc')} ${station.name}`}
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        </div>
      )}

      <div className="detail-specs">
        <div className="detail-spec">
          <span className="detail-spec__label">{tr("Công suất tối đa")}</span>
          <strong className="detail-spec__value">{tr(powerValue)}</strong>
          <span className="detail-spec__sub">{tr(powerSub)}</span>
        </div>
        <div className="detail-spec">
          <span className="detail-spec__label">{tr("Thiết bị")}</span>
          <strong className="detail-spec__value">{tr(stats.totalPillars || fact?.pillars ? (stats.totalPillars || fact?.pillars) + ' trụ' : station.chargers ? station.chargers + ' điểm sạc' : 'Chưa rõ')}</strong>
          <span className="detail-spec__sub">{tr(stats.totalConnectors ? stats.totalConnectors + ' cổng' : fact ? 'Cộng đồng báo' : 'Số trụ / điểm sạc')}</span>
        </div>
        <div className="detail-spec">
          <span className="detail-spec__label">{tr(station.owner === 'Chưa rõ' ? 'Mạng sạc' : 'Đơn vị vận hành')}</span>
          <strong className="detail-spec__value detail-spec__value--sm">{tr(station.owner === 'Chưa rõ' ? station.brand : station.owner)}</strong>
          <span className="detail-spec__sub">{tr(station.owner === 'Chưa rõ' ? station.venueBrand : station.brand)}</span>
        </div>
        <div className="detail-spec">
          <span className="detail-spec__label">{tr(station.phone ? 'Hotline trạm' : 'Khu vực')}</span>
          {station.phone ? (
            <>
              <a className="detail-spec__phone" href={`tel:${station.phone}`}>
                {station.phone}
              </a>
              <span className="detail-spec__sub">{tr(station.province || 'Việt Nam')}</span>
            </>
          ) : (
            <>
              <strong className="detail-spec__value detail-spec__value--sm">
                {tr(station.province || 'Việt Nam')}
              </strong>
              <span className="detail-spec__sub">
                {tr(station.type === 'Chưa rõ' ? 'Chưa rõ quyền vào' : station.type)}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="detail-location">
        <p className="m-detail__address">
          <MapPin size={15} strokeWidth={2.2} aria-hidden="true" />
          <span>{station.address || station.province || tr('Chưa có địa chỉ chi tiết')}</span>
        </p>
        {landmarkNote && <p className="detail-location__note">{tr("Ghi chú vị trí:")} {tr(landmarkNote)}</p>}
        <div className="detail-location__coords">
          <span>GPS: {coordsText}</span>
          <button type="button" className="detail-location__copy" onClick={() => { track('copy_coords'); void handleCopyCoords() }}>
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

      {routePreview && (
        <div className="detail-route-card" role="status">
          <div className="detail-route-card__info">
            <Route size={15} strokeWidth={2.3} aria-hidden="true" />
            <strong>
              {tr(formatRouteSummary(routePreview.distanceMeters, routePreview.durationSeconds))}
            </strong>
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

      {visitsSlot}
      {tr(pillars.length === 0 && communitySlot)}

      {pillars.length > 0 ? (
        <>
          <div className="m-detail__section-row">
            <h3 className="m-detail__section">
              <PlugZap size={15} strokeWidth={2.2} aria-hidden="true" />
              {tr("Chi tiết trụ sạc (")}{pillars.length})
            </h3>
          </div>

          {station.status === 'Tạm dừng' && (
            <p className="m-detail__warning">
              <AlertTriangle size={14} strokeWidth={2.2} aria-hidden="true" />
              <span>{tr("Nguồn dữ liệu ghi nhận trạm tạm dừng.")}</span>
            </p>
          )}

          <ul className="m-detail__pillars">
            {pillars.map((p, i) => {
              const connectorTypeLabel = tr(formatConnectorType(p.connectorType))
              const detail = [p.vendor, p.model, connectorTypeLabel].filter(Boolean).join(' · ')
              return (
                <li className="m-detail__pillar" key={i}>
                  <div className="m-detail__pillar-row">
                    <span className="m-detail__pillar-name">{tr(p.name || `Trụ ${i + 1}`)}</span>
                    <span
                      className={`m-detail__pillar-power ${
                        p.current === 'DC' ? 'm-detail__pillar-power--dc' : ''
                      }`}
                    >
                      {tr(pillarLabel(p))}
                    </span>
                  </div>
                  {detail && <p className="m-detail__pillar-detail">{tr(detail)}</p>}
                  {p.connectors.length > 0 && <span>{tr(p.connectors.length + ' cổng')}</span>}
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <div className="m-detail__nopillars-box">
          <p className="m-detail__nopillars">{tr("Chưa có dữ liệu chi tiết từng trụ của")} {station.brand === 'Khác' ? tr('Khác') : station.brand}.</p>
        </div>
      )}

      {stationUpdatedLabel && (
        <p className="m-detail__updated">
          {tr(station.updatedAt ? 'Dữ liệu trạm' : 'Bản tổng hợp')} · {tr(stationUpdatedLabel)}
        </p>
      )}

      <ExploreNearby key={station.id} station={station} onOpenPlace={onOpenPlace} />
    </div>
  )
}

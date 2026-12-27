import { tr } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import { Check, Coffee, Compass, Globe2, Info, Layers, LocateFixed, Map as MapIcon, MapPinPlus, Moon, Satellite, Sun } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useMapLibre, type MapStyleKey, type Selection } from '../hooks/useMapLibre'
import type { AppMode, Place, Station, UserLocation } from '../types'
import { REGISTERED_BRANDS } from '../utils/brands'
import { isVietmapTilesConfigured } from '../utils/vietmap'
import { isGoongTilesConfigured } from '../utils/goong'
import type { AnchorPoint } from '../utils/navigation'
import { useBackHandler } from '../native/back'
import { setStatusBarDark } from '../native/bridge'

interface MapViewProps {
  tumlum: boolean
  mode: AppMode
  stations: Station[]
  places: Place[]
  showCafesOverlay: boolean
  onToggleCafesOverlay: () => void
  provinceFilter?: string
  routeCoords?: [number, number][] | null
  anchorPoint?: AnchorPoint | null
  selection: Selection | null
  userLocation: UserLocation | null
  nearMe: boolean
  onSelect: (selection: Selection) => void
  onClearSelection: () => void
  onUserLocation: (location: UserLocation) => void
  onLocateError?: (code: number) => void
  /** App: nút định vị riêng, đi qua quyền của máy thay cho nút có sẵn của bản đồ. */
  onLocate?: () => void
  locating?: boolean
  recenter?: number
  /** Mở form báo trạm mới; không truyền thì không hiện nút. */
  onAddStation?: () => void
  variant?: 'desktop' | 'mobile'
}

const STYLE_OPTIONS: { key: MapStyleKey; label: string; Icon: LucideIcon }[] = [
  { key: 'light', label: 'Sáng', Icon: Sun },
  { key: 'dark', label: 'Tối', Icon: Moon },
  { key: 'satellite', label: 'Vệ tinh', Icon: Satellite },
  ...(isVietmapTilesConfigured()
    ? [{ key: 'vietmap' as const, label: 'VietMap', Icon: MapIcon }]
    : []),
  ...(isGoongTilesConfigured()
    ? [{ key: 'goong' as const, label: 'Goong', Icon: Compass }]
    : [])
]

export function MapView({ variant = 'desktop', onAddStation, onLocate, locating, ...props }: MapViewProps) {
  const { containerRef, styleKey, changeStyle, globe, toggleGlobe, mapError } = useMapLibre({
    ...props,
    ownLocate: Boolean(onLocate),
    isMobile: variant === 'mobile'
  })
  const [layersOpen, setLayersOpen] = useState(false)
  // App: nút Back đóng bảng chọn lớp bản đồ, thanh trạng thái đổi màu chữ theo nền bản đồ.
  useBackHandler(layersOpen, () => setLayersOpen(false))
  useEffect(() => {
    setStatusBarDark(variant === 'mobile' && (styleKey === 'dark' || styleKey === 'satellite'))
    // Rời bản đồ (mở Lịch trình): trả thanh trạng thái về chữ tối cho nền sáng.
    return () => setStatusBarDark(false)
  }, [variant, styleKey])
  const [legendOpen, setLegendOpen] = useState(false)
  useBackHandler(legendOpen, () => setLegendOpen(false))
  const fabStackRef = useRef<HTMLDivElement>(null)
  const hasOverlayCafes = props.mode === 'stations' && props.places.length > 0

  useEffect(() => {
    if (!layersOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (!fabStackRef.current?.contains(e.target as Node)) {
        setLayersOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLayersOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [layersOpen])

  return (
    <>
      <div ref={containerRef} className="map" role="application" aria-label={tr("Bản đồ")} />
      {mapError && (
        <div className="map-fallback" role="status">
          <p>{tr(mapError)}</p>
        </div>
      )}

      {variant === 'desktop' ? (
        <>
          <div className="map-toolbar" role="group" aria-label={tr("Chế độ hiển thị bản đồ")}>
            <div className="segmented">
              {STYLE_OPTIONS.map(({ key, label, Icon }) => (
                <button
                  key={key}
                  type="button"
                  className={`segmented__btn ${styleKey === key ? 'segmented__btn--active' : ''}`}
                  onClick={() => changeStyle(key)}
                  aria-pressed={styleKey === key}
                >
                  <Icon size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>{tr(label)}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className={`globe-btn ${globe ? 'globe-btn--active' : ''}`}
              onClick={toggleGlobe}
              aria-pressed={globe}
              title={tr("Chế độ địa cầu")}
            >
              <Globe2 size={15} strokeWidth={2.2} aria-hidden="true" />
              <span>{tr("Địa cầu")}</span>
            </button>
            {hasOverlayCafes && (
              <button
                type="button"
                className={`globe-btn ${props.showCafesOverlay ? 'globe-btn--cafe' : ''}`}
                onClick={props.onToggleCafesOverlay}
                aria-pressed={props.showCafesOverlay}
                title={tr("Hiện thêm quán cà phê quanh trạm")}
              >
                <Coffee size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>{tr("Cà phê")}</span>
              </button>
            )}
            {onAddStation && props.mode === 'stations' && (
              <button type="button" className="globe-btn" onClick={onAddStation} title={tr("Báo trạm chưa có trên bản đồ")}>
                <MapPinPlus size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>{tr("Báo trạm mới")}</span>
              </button>
            )}
          </div>

          {props.mode === 'stations' && (
            <div className={`map-legend ${legendOpen ? '' : 'map-legend--collapsed'}`}>
              <button
                type="button"
                className="map-legend__toggle"
                onClick={() => setLegendOpen((v) => !v)}
                aria-expanded={legendOpen}
              >
                <Info size={13} strokeWidth={2.3} aria-hidden="true" />
                <span>{tr("Chú giải")}</span>
              </button>
              {legendOpen && (
                <div className="map-legend__body">
                  <div className="map-legend__brands">
                    {REGISTERED_BRANDS.map((b) => (
                      <span className="map-legend__brand" key={b.key}>
                        <img src={b.logo} alt="" aria-hidden="true" />
                        <span>{b.name}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="m-fab-stack" ref={fabStackRef}>
          {layersOpen && (
            <div className="m-layers-menu" role="menu">
              {STYLE_OPTIONS.map(({ key, label, Icon }) => (
                <button
                  key={key}
                  type="button"
                  role="menuitemradio"
                  aria-checked={styleKey === key}
                  className="m-layers-menu__item"
                  onClick={() => {
                    changeStyle(key)
                    setLayersOpen(false)
                  }}
                >
                  <Icon size={15} strokeWidth={2.2} aria-hidden="true" />
                  <span>{tr(label)}</span>
                  {styleKey === key && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
                </button>
              ))}
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={globe}
                className="m-layers-menu__item"
                onClick={() => {
                  toggleGlobe()
                  setLayersOpen(false)
                }}
              >
                <Globe2 size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>{tr("Địa cầu")}</span>
                {globe && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
              </button>
              {hasOverlayCafes && (
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={props.showCafesOverlay}
                  className="m-layers-menu__item"
                  onClick={() => {
                    props.onToggleCafesOverlay()
                    setLayersOpen(false)
                  }}
                >
                  <Coffee size={15} strokeWidth={2.2} aria-hidden="true" />
                  <span>{tr("Hiện thêm cà phê")}</span>
                  {props.showCafesOverlay && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
                </button>
              )}
            </div>
          )}
          <button
            type="button"
            className="m-fab"
            onClick={() => setLayersOpen((v) => !v)}
            aria-expanded={layersOpen}
            aria-label={tr("Chế độ hiển thị bản đồ")}
          >
            <Layers size={21} strokeWidth={2} aria-hidden="true" />
          </button>
          {onLocate && (
            <button type="button" className="m-fab m-fab--locate" onClick={onLocate} disabled={locating}
              aria-label={tr("Về vị trí của tôi")}>
              <LocateFixed size={21} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
          {onAddStation && props.mode === 'stations' && (
            <button type="button" className="m-fab m-fab--add" onClick={onAddStation} aria-label={tr("Báo trạm mới")}>
              <MapPinPlus size={21} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </>
  )
}

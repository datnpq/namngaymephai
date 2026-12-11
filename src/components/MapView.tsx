import { useEffect, useRef, useState } from 'react'
import { Check, Globe2, Layers, Moon, Satellite, Sun } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useMapLibre, type MapStyleKey, type Selection } from '../hooks/useMapLibre'
import type { Station, UserLocation } from '../types'

interface MapViewProps {
  stations: Station[]
  selection: Selection | null
  userLocation: UserLocation | null
  nearMe: boolean
  onSelect: (selection: Selection) => void
  onClearSelection: () => void
  onUserLocation: (location: UserLocation) => void
  variant?: 'desktop' | 'mobile'
}

const STYLE_OPTIONS: { key: MapStyleKey; label: string; Icon: LucideIcon }[] = [
  { key: 'light', label: 'Sáng', Icon: Sun },
  { key: 'dark', label: 'Tối', Icon: Moon },
  { key: 'satellite', label: 'Vệ tinh', Icon: Satellite }
]

export function MapView({ variant = 'desktop', ...props }: MapViewProps) {
  const { containerRef, styleKey, changeStyle, globe, toggleGlobe } = useMapLibre({
    ...props,
    isMobile: variant === 'mobile'
  })
  const [layersOpen, setLayersOpen] = useState(false)
  const fabStackRef = useRef<HTMLDivElement>(null)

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
      <div ref={containerRef} className="map" role="application" aria-label="Bản đồ trạm sạc" />

      {variant === 'desktop' ? (
        <div className="map-toolbar" role="group" aria-label="Chế độ hiển thị bản đồ">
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
                <span>{label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`globe-btn ${globe ? 'globe-btn--active' : ''}`}
            onClick={toggleGlobe}
            aria-pressed={globe}
            title="Chế độ địa cầu"
          >
            <Globe2 size={15} strokeWidth={2.2} aria-hidden="true" />
            <span>Địa cầu</span>
          </button>
        </div>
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
                  <span>{label}</span>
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
                <span>Địa cầu</span>
                {globe && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
              </button>
            </div>
          )}
          <button
            type="button"
            className="m-fab"
            onClick={() => setLayersOpen((v) => !v)}
            aria-expanded={layersOpen}
            aria-label="Chế độ hiển thị bản đồ"
          >
            <Layers size={19} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  )
}

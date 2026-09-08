import { useEffect, useMemo, useState } from 'react'
import { Zap } from 'lucide-react'
import type { StationFilter, StationsData, UserLocation } from './types'
import { fetchStations } from './data/stations'
import { haversineKm } from './utils/distance'
import { useGeolocation } from './hooks/useGeolocation'
import { useIsMobile } from './hooks/useIsMobile'
import type { Selection } from './hooks/useMapLibre'
import { MapView } from './components/MapView'
import { FilterBar } from './components/FilterBar'
import { StatsBar } from './components/StatsBar'
import { StationList } from './components/StationList'
import { MobileTopBar } from './components/mobile/MobileTopBar'
import { MobileSheet, type SheetSnap } from './components/mobile/MobileSheet'
import { StationDetail } from './components/mobile/StationDetail'

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
}

const NEAR_ME_RADIUS_KM = 5

export default function App() {
  const [data, setData] = useState<StationsData | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [filter, setFilter] = useState<StationFilter>({
    query: '',
    status: 'all',
    type: 'all',
    brand: 'all'
  })
  const [selection, setSelection] = useState<Selection | null>(null)
  const [nearMe, setNearMe] = useState(false)
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>('half')
  const geo = useGeolocation()
  const isMobile = useIsMobile()

  useEffect(() => {
    fetchStations().then(setData).catch((err: Error) => setLoadError(err.message))
  }, [])

  const stations = data?.stations ?? null

  const brands = useMemo(
    () => [...new Set((stations ?? []).map((s) => s.brand))].sort(),
    [stations]
  )

  const filtered = useMemo(() => {
    if (!stations) return []
    const query = normalizeText(filter.query.trim())
    let result = stations.filter((s) => {
      if (filter.brand !== 'all' && s.brand !== filter.brand) return false
      if (filter.status !== 'all' && s.status !== filter.status) return false
      if (filter.type !== 'all' && s.type !== filter.type) return false
      if (query && !normalizeText(`${s.name} ${s.address}`).includes(query)) return false
      return true
    })
    if (nearMe && geo.location) {
      const from = geo.location
      result = result
        .filter((s) => haversineKm(from, s) <= NEAR_ME_RADIUS_KM)
        .sort((a, b) => haversineKm(from, a) - haversineKm(from, b))
    }
    return result
  }, [stations, filter, nearMe, geo.location])

  const selectedStation = useMemo(
    () => (selection ? (filtered.find((s) => s.id === selection.id) ?? stations?.find((s) => s.id === selection.id) ?? null) : null),
    [selection, filtered, stations]
  )

  const handleNearMe = () => {
    if (nearMe) {
      setNearMe(false)
      return
    }
    setNearMe(true)
    if (!geo.location) geo.locate()
  }

  const handleUserLocation = (location: UserLocation) => {
    geo.setLocation(location)
  }

  const handleSelect = (sel: Selection) => {
    setSelection(sel)
    if (isMobile) setSheetSnap('half')
  }

  const countLabel =
    stations === null
      ? 'Đang tải dữ liệu…'
      : nearMe && geo.location
        ? `${filtered.length} trạm trong bán kính ${NEAR_ME_RADIUS_KM} km`
        : `${filtered.length} trạm`

  if (loadError) {
    return (
      <div className="app-error">
        <h1>Bản đồ trạm sạc</h1>
        <p>{loadError}</p>
      </div>
    )
  }

  // ---------- Mobile: map fullscreen + topbar nổi + bottom sheet ----------
  if (isMobile) {
    return (
      <div className="m-app">
        <div className="m-map">
          <MapView
            variant="mobile"
            stations={filtered}
            selection={selection}
            onSelect={handleSelect}
            onUserLocation={handleUserLocation}
          />
        </div>
        <MobileTopBar
          filter={filter}
          brands={brands}
          onChange={setFilter}
          onNearMe={handleNearMe}
          locating={geo.locating}
          nearMeActive={nearMe && !!geo.location}
        />
        <MobileSheet
          snap={sheetSnap}
          onSnapChange={setSheetSnap}
          header={
            <div className="m-sheet__title">
              {selectedStation ? (
                <strong>{selectedStation.name}</strong>
              ) : (
                <>
                  <strong>{countLabel}</strong>
                  {geo.error && nearMe && <span className="m-sheet__error"> · {geo.error}</span>}
                </>
              )}
            </div>
          }
        >
          {selectedStation ? (
            <StationDetail
              station={selectedStation}
              distanceKm={geo.location ? haversineKm(geo.location, selectedStation) : undefined}
              onBack={() => setSelection(null)}
            />
          ) : (
            <StationList
              stations={filtered}
              userLocation={nearMe ? geo.location : null}
              selectedId={null}
              onSelect={(id) => handleSelect({ id, origin: 'list' })}
              emptyMessage={
                nearMe && geo.location
                  ? `Không có trạm nào trong bán kính ${NEAR_ME_RADIUS_KM} km quanh bạn.`
                  : undefined
              }
            />
          )}
        </MobileSheet>
      </div>
    )
  }

  // ---------- Desktop: sidebar + map ----------
  return (
    <div className="app">
      <aside className="panel">
        <header className="panel__header">
          <h1 className="panel__title">
            <span className="panel__title-icon" aria-hidden="true">
              <Zap size={17} strokeWidth={2.4} fill="currentColor" />
            </span>
            Bản đồ trạm sạc
          </h1>
          <StatsBar stations={filtered} />
          <FilterBar
            filter={filter}
            brands={brands}
            onChange={setFilter}
            onNearMe={handleNearMe}
            locating={geo.locating}
            nearMeActive={nearMe && !!geo.location}
          />
          {geo.error && nearMe && <p className="panel__geo-error">{geo.error}</p>}
          <p className="panel__count" aria-live="polite">
            {countLabel}
            {data && (
              <span className="panel__updated">
                {' '}
                · dữ liệu {new Date(data.updatedAt).toLocaleDateString('vi-VN')}
              </span>
            )}
          </p>
        </header>
        <StationList
          stations={filtered}
          userLocation={nearMe ? geo.location : null}
          selectedId={selection?.id ?? null}
          onSelect={(id) => setSelection({ id, origin: 'list' })}
          emptyMessage={
            nearMe && geo.location
              ? `Không có trạm nào trong bán kính ${NEAR_ME_RADIUS_KM} km quanh bạn.`
              : undefined
          }
        />
      </aside>
      <main className="map-container">
        <MapView
          stations={filtered}
          selection={selection}
          onSelect={setSelection}
          onUserLocation={handleUserLocation}
        />
      </main>
    </div>
  )
}

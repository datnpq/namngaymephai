import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RotateCcw, WifiOff, Zap } from 'lucide-react'
import type { StationFilter, StationsData, UserLocation } from './types'
import { fetchStations } from './data/stations'
import { formatKm, haversineKm } from './utils/distance'
import { useGeolocation } from './hooks/useGeolocation'
import { useIsMobile } from './hooks/useIsMobile'
import type { Selection } from './hooks/useMapLibre'
import { MapView } from './components/MapView'
import { FilterBar, RADIUS_OPTIONS } from './components/FilterBar'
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

const DEFAULT_FILTER: StationFilter = {
  query: '',
  status: 'all',
  type: 'all',
  brand: 'all',
  onlyDc: false,
  onlyAvailable: false
}

export default function App() {
  const [data, setData] = useState<StationsData | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [filter, setFilter] = useState<StationFilter>(DEFAULT_FILTER)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [nearMe, setNearMe] = useState(false)
  const [nearMeRadiusKm, setNearMeRadiusKm] = useState<number>(RADIUS_OPTIONS[0])
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>('half')
  const [isOnline, setIsOnline] = useState(() => navigator.onLine)
  const initialUrlHandledRef = useRef(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const geo = useGeolocation()
  const isMobile = useIsMobile()

  const loadStations = useCallback(() => {
    setLoadError(null)
    fetchStations().then(setData).catch((err: Error) => setLoadError(err.message))
  }, [])

  useEffect(() => {
    loadStations()
  }, [loadStations])

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  // Phím tắt desktop: "/" hoặc Ctrl/Cmd+K để tìm, Escape để bỏ chọn / rời ô tìm
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !isMobile)) {
        const tag = (e.target as HTMLElement | null)?.tagName
        if (e.key === '/' && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT')) return
        e.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      } else if (e.key === 'Escape') {
        if (document.activeElement === searchInputRef.current) {
          searchInputRef.current?.blur()
        } else {
          setSelection(null)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isMobile])

  const stations = data?.stations ?? null

  // Đọc ?station=<id> khi tải trang lần đầu
  useEffect(() => {
    if (!stations || initialUrlHandledRef.current) return
    initialUrlHandledRef.current = true
    const id = new URLSearchParams(window.location.search).get('station')
    if (id && stations.some((s) => s.id === id)) {
      setSelection({ id, origin: 'list' })
    }
  }, [stations])

  // Đồng bộ lựa chọn trạm lên URL (?station=<id>) để dễ chia sẻ và F5 không mất
  useEffect(() => {
    if (!initialUrlHandledRef.current) return
    const url = new URL(window.location.href)
    if (selection) url.searchParams.set('station', selection.id)
    else url.searchParams.delete('station')
    const next = `${url.pathname}${url.search}${url.hash}`
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
    if (next !== current) window.history.replaceState(null, '', next)
  }, [selection])

  const brands = useMemo(
    () => [...new Set((stations ?? []).map((s) => s.brand))].sort(),
    [stations]
  )

  const baseFiltered = useMemo(() => {
    if (!stations) return []
    const query = normalizeText(filter.query.trim())
    return stations.filter((s) => {
      if (filter.brand !== 'all' && s.brand !== filter.brand) return false
      if (filter.status !== 'all' && s.status !== filter.status) return false
      if (filter.type !== 'all' && s.type !== filter.type) return false
      if (filter.onlyDc && !s.pillars.some((p) => p.current === 'DC')) return false
      if (filter.onlyAvailable && !s.pillars.some((p) => p.status === 'available')) return false
      if (query && !normalizeText(`${s.name} ${s.address} ${s.brand}`).includes(query)) return false
      return true
    })
  }, [stations, filter])

  const filtered = useMemo(() => {
    if (!geo.location) return baseFiltered
    const from = geo.location
    const list = nearMe
      ? baseFiltered.filter((s) => haversineKm(from, s) <= nearMeRadiusKm)
      : [...baseFiltered]
    return list.sort((a, b) => haversineKm(from, a) - haversineKm(from, b))
  }, [baseFiltered, nearMe, nearMeRadiusKm, geo.location])

  // Bỏ chọn nếu trạm đang chọn bị bộ lọc ẩn đi
  useEffect(() => {
    if (!stations || !selection) return
    if (!filtered.some((s) => s.id === selection.id)) {
      setSelection(null)
    }
  }, [stations, filtered, selection])

  const selectedStation = useMemo(
    () => (selection ? (filtered.find((s) => s.id === selection.id) ?? null) : null),
    [selection, filtered]
  )

  const nearestFallback = useMemo(() => {
    if (!nearMe || !geo.location || filtered.length > 0 || baseFiltered.length === 0) return null
    const from = geo.location
    let closestKm = Infinity
    for (const s of baseFiltered) {
      const km = haversineKm(from, s)
      if (km < closestKm) closestKm = km
    }
    const nextRadius = RADIUS_OPTIONS.find((r) => r > nearMeRadiusKm) ?? null
    return { closestKm, nextRadius }
  }, [nearMe, geo.location, filtered.length, baseFiltered, nearMeRadiusKm])

  const handleNearMe = () => {
    if (nearMe && geo.location) {
      setNearMe(false)
      return
    }
    setNearMe(true)
    if (!geo.location) geo.locate()
  }

  const handleReset = () => {
    setFilter(DEFAULT_FILTER)
    setNearMe(false)
    setNearMeRadiusKm(RADIUS_OPTIONS[0])
  }

  const handleUserLocation = (location: UserLocation) => {
    geo.setLocation(location)
  }

  const handleSelect = (sel: Selection) => {
    setSelection(sel)
    if (isMobile) setSheetSnap('half')
  }

  const handleClearSelection = useCallback(() => {
    setSelection(null)
  }, [])

  const totalChargers = useMemo(
    () => filtered.reduce((sum, s) => sum + s.chargers, 0),
    [filtered]
  )

  const countLabel =
    stations === null
      ? 'Đang tải dữ liệu…'
      : nearMe && geo.location
        ? `${filtered.length} trạm trong bán kính ${nearMeRadiusKm} km`
        : `${filtered.length} trạm`

  const emptyStateProps = nearestFallback
    ? {
        emptyMessage: `Không có trạm nào trong bán kính ${nearMeRadiusKm} km (trạm gần nhất cách ${formatKm(nearestFallback.closestKm)}).`,
        emptyActionLabel: nearestFallback.nextRadius
          ? `Mở rộng ${nearestFallback.nextRadius} km`
          : 'Xem tất cả trạm',
        onEmptyAction: () => {
          if (nearestFallback.nextRadius) setNearMeRadiusKm(nearestFallback.nextRadius)
          else setNearMe(false)
        }
      }
    : {}

  if (loadError) {
    return (
      <div className="app-error">
        <h1>Bản đồ trạm sạc</h1>
        <p>{loadError}</p>
        <button type="button" className="btn btn--near-me btn--retry" onClick={loadStations}>
          <RotateCcw size={15} strokeWidth={2.2} aria-hidden="true" />
          Thử lại
        </button>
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
            userLocation={geo.location}
            nearMe={nearMe}
            onSelect={handleSelect}
            onClearSelection={handleClearSelection}
            onUserLocation={handleUserLocation}
          />
        </div>
        <MobileTopBar
          filter={filter}
          brands={brands}
          onChange={setFilter}
          onNearMe={handleNearMe}
          onReset={handleReset}
          locating={geo.locating}
          nearMeActive={nearMe && !!geo.location}
          nearMeRadiusKm={nearMeRadiusKm}
          onRadiusChange={setNearMeRadiusKm}
        />
        {!isOnline && (
          <div className="offline-pill" role="status">
            <WifiOff size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>Ngoại tuyến — dữ liệu đã lưu</span>
          </div>
        )}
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
                  {stations !== null && (
                    <span className="m-sheet__sub"> · {totalChargers} điểm sạc</span>
                  )}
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
              onBack={handleClearSelection}
            />
          ) : (
            <StationList
              stations={filtered}
              userLocation={geo.location}
              selectedId={null}
              loading={stations === null}
              onSelect={(id) => handleSelect({ id, origin: 'list' })}
              {...emptyStateProps}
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
          <div className="panel__brand-row">
            <h1 className="panel__title">
              <span className="panel__title-icon" aria-hidden="true">
                <Zap size={17} strokeWidth={2.4} fill="currentColor" />
              </span>
              Bản đồ trạm sạc
            </h1>
            <a className="panel__home-link" href="/" title="Trang giới thiệu Nằm Ngay Mé Phải">
              namngaymephai
            </a>
          </div>
          {!isOnline && (
            <p className="panel__offline" role="status">
              <WifiOff size={13} strokeWidth={2.2} aria-hidden="true" />
              <span>Đang ngoại tuyến — dùng dữ liệu trạm đã lưu</span>
            </p>
          )}
          <StatsBar stations={filtered} />
          <FilterBar
            filter={filter}
            brands={brands}
            searchInputRef={searchInputRef}
            onChange={setFilter}
            onNearMe={handleNearMe}
            onReset={handleReset}
            locating={geo.locating}
            nearMeActive={nearMe && !!geo.location}
            nearMeRadiusKm={nearMeRadiusKm}
            onRadiusChange={setNearMeRadiusKm}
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
          userLocation={geo.location}
          selectedId={selection?.id ?? null}
          loading={stations === null}
          onSelect={(id) => setSelection({ id, origin: 'list' })}
          {...emptyStateProps}
        />
      </aside>
      <main className="map-container">
        <MapView
          stations={filtered}
          selection={selection}
          userLocation={geo.location}
          nearMe={nearMe}
          onSelect={setSelection}
          onClearSelection={handleClearSelection}
          onUserLocation={handleUserLocation}
        />
      </main>
    </div>
  )
}

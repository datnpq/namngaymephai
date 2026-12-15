import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpDown, Check, LocateFixed, Navigation, Plus, Route, Utensils, Zap } from 'lucide-react'
import type { Place, Station, UserLocation } from '../types'
import { useMapLibre, type Selection } from '../hooks/useMapLibre'
import { useGeolocation } from '../hooks/useGeolocation'
import { fetchBestRoute, formatRouteSummary, type AnchorPoint, type RoutePreview } from '../utils/navigation'
import { alongRoute, suggestStops, tripUrl, type Stop } from '../utils/trip'
import { formatKm, haversineKm } from '../utils/distance'
import { stationMaxPower } from '../utils/pillars'
import { normalizeText } from '../utils/text'
import { AddressSuggest } from './AddressSuggest'

const cities: AnchorPoint[] = [
  { label: 'TP.HCM', lat: 10.7769, lng: 106.7009 },
  { label: 'Đà Lạt', lat: 11.9404, lng: 108.438 },
  { label: 'Vũng Tàu', lat: 10.346, lng: 107.084 },
  { label: 'Nha Trang', lat: 12.239, lng: 109.196 },
  { label: 'Đà Nẵng', lat: 16.064, lng: 108.223 },
  { label: 'Hà Nội', lat: 21.0286, lng: 105.8522 }
]

function Endpoint({ label, point, pick }: {
  label: string; point: AnchorPoint | null; pick: (point: AnchorPoint | null) => void
}) {
  const [text, setText] = useState('')
  useEffect(() => { if (point) setText('') }, [point])
  const [focus, setFocus] = useState(false)
  const query = normalizeText(text.trim())
  const matches = cities.filter(c => normalizeText(c.label).includes(query))
  function choose(p: AnchorPoint) {
    pick(p)
    setFocus(false)
    setText('')
  }
  return <div className="endpoint">
    <label>{label}
      <input placeholder="Nhập địa chỉ hoặc thành phố" value={point?.label ?? text}
        onFocus={e => { setFocus(true); e.target.select() }}
        onChange={e => { pick(null); setText(e.target.value); setFocus(true) }}
        onKeyDown={e => {
          if (e.key === 'Enter' && matches.length === 1) choose(matches[0])
          if (e.key === 'Escape') setFocus(false)
        }} />
    </label>
    {focus && !point && <>
      <div className="cities">{matches.map(c => <button key={c.label} onClick={() => choose(c)}>{c.label}</button>)}</div>
      <AddressSuggest query={text} localMatchCount={0} onPickAnchor={choose} />
    </>}
  </div>
}

interface Props {
  stations: Station[] | null
  food: Place[] | null
  location: UserLocation | null
  tumlum: boolean
  onClose: () => void
}

export function TripPlanner({ stations, food, location, tumlum, onClose }: Props) {
  const gps = useGeolocation()
  const [start, setStart] = useState<AnchorPoint | null>(location ? { ...location, label: 'Vị trí của tôi' } : null)
  const [end, setEnd] = useState<AnchorPoint | null>(null)
  const [route, setRoute] = useState<RoutePreview | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [network, setNetwork] = useState('all')
  const [radius, setRadius] = useState(1)
  const [selected, setSelected] = useState<Stop[]>([])
  const [selection, setSelection] = useState<Selection | null>(null)
  const [overview, setOverview] = useState(0)
  const request = useRef<AbortController | null>(null)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (gps.location) setStart({ ...gps.location, label: 'Vị trí của tôi' })
  }, [gps.location])

  const nearby = useMemo(() => route && stations && food
    ? alongRoute(route.coordinates, [...stations, ...food], route.distanceMeters / 1000)
    : [], [route, stations, food])
  const brands = useMemo(() => [...new Set(nearby.flatMap(({ point }) =>
    'owner' in point ? [point.brand] : []))].sort(), [nearby])
  const stops = useMemo(() => {
    const leg = Math.max(2, Math.min(30, (route?.distanceMeters ?? 0) / 5000))
    const total = (route?.distanceMeters ?? 0) / 1000
    const margin = total >= 50 ? 5 : 0
    return suggestStops(nearby.filter(s => s.km >= margin && s.km <= total - margin), network, radius, leg)
  }, [nearby, network, radius, route])
  const visible = useMemo(() => [...new Set([...selected, ...stops])].sort((a,b) => a.km - b.km), [selected, stops])
  const chargers = useMemo(() => visible.flatMap(s => 'owner' in s.point ? [s.point] : []), [visible])
  const meals = useMemo(() => visible.flatMap(s => 'owner' in s.point ? [] : [s.point]), [visible])
  const coords = useMemo(() => route?.coordinates.slice(), [route, overview])
  const { containerRef, mapError } = useMapLibre({
    trip: true, tumlum, mode: 'stations', stations: chargers, places: meals, routeCoords: coords,
    selection, userLocation: null, nearMe: false, isMobile: false, showCafesOverlay: true,
    onClearSelection: () => setSelection(null), onUserLocation: () => {},
    onSelect: s => {
      setSelection(s)
      document.getElementById('trip-' + s.id)?.scrollIntoView({ block: 'nearest' })
    }
  })

  function resetView() {
    setSelection(null)
    list.current?.scrollTo(0, 0)
    setOverview(v => v + 1)
  }

  async function plan(a: AnchorPoint, b: AnchorPoint) {
    if (haversineKm(a, b) < 0.1) return setError('Chọn hai điểm khác nhau.')
    setStart(a)
    setEnd(b)
    setBusy(true)
    setError('')
    const ctrl = new AbortController()
    request.current = ctrl
    const timer = window.setTimeout(() => ctrl.abort(), 20000)
    try {
      const result = await fetchBestRoute('trip', a, b, { vehicle: 'car', signal: ctrl.signal })
      if (!result || !result.distanceMeters) throw new Error()
      setRoute(result)
      setNetwork('all')
      setSelected([])
      resetView()
    } catch {
      setError('Chưa tìm được đường ô tô. Kiểm tra kết nối hoặc thử địa chỉ khác.')
    } finally {
      clearTimeout(timer)
      setBusy(false)
    }
  }

  const trip = route && start && end
  return <main className={trip ? 'trip planned' : 'trip'} data-theme={tumlum ? 'tumlum' : 'classic'}>
    <section className="trip-panel">
      <header>
        <button className="trip-back" onClick={onClose}><ArrowLeft size={17} /> Bản đồ</button>
        {trip && <button onClick={() => { setRoute(null); setSelected([]); resetView() }}>Đổi tuyến</button>}
      </header>
      {!route || !start || !end ? <fieldset disabled={busy || gps.locating}>
        <h1><Route /> Lên lịch trình</h1>
        <p>Chọn đường đi để tìm trạm sạc ô tô và quán ăn dọc tuyến.</p>
        <Endpoint label="Đi từ" point={start} pick={setStart} />
        <div className="trip-tools">
          <button onClick={gps.locate}><LocateFixed size={16} /> {gps.locating ? 'Đang định vị…' : 'Vị trí của tôi'}</button>
          <button disabled={!start || !end} onClick={() => { setStart(end); setEnd(start) }}>
            <ArrowUpDown size={15} /> Đảo chiều
          </button>
        </div>
        <Endpoint label="Đến" point={end} pick={setEnd} />
        {(error || gps.error) && <p role="alert">{error || gps.error}</p>}
        <button className="trip-primary" disabled={!start || !end} onClick={() => start && end && plan(start, end)}>
          {busy ? 'Đang tìm đường…' : 'Tìm điểm dừng'}
        </button>
        <button className="example" onClick={() => plan(cities[0], cities[1])}>Thử tuyến TP.HCM → Đà Lạt</button>
      </fieldset> : <>
        <div className="trip-summary">
          <h1>{start.label} → {end.label}</h1>
          <strong>{formatRouteSummary(route.distanceMeters, route.durationSeconds)}</strong>
          <p aria-live="polite">{!stations || !food ? 'Đang tìm điểm dừng…' :
            chargers.length + ' trạm sạc · ' + meals.length + ' quán ăn gợi ý'}</p>
          <div className="trip-tools">
            <select aria-label="Mạng sạc dọc đường" value={network} onChange={e => { setNetwork(e.target.value); resetView() }}>
              <option value="all">Mọi mạng sạc</option><option value="vetc">Đối tác VETC</option>
              {brands.map(b => <option key={b}>{b}</option>)}
            </select>
            <select aria-label="Khoảng cách tới tuyến" value={radius} onChange={e => { setRadius(+e.target.value); resetView() }}>
              {[0.5,1,3].map(r => <option value={r} key={r}>Cách tuyến ≤ {r < 1 ? '500 m' : r + ' km'}</option>)}
            </select>
          </div>
        </div>
        <div className="trip-stops" ref={list}>
          <p>Khoảng cách tính theo đường thẳng tới tuyến gốc. Kiểm tra lối vào, giờ mở và khả năng sạc trước khi ghé.</p>
          {network === 'vetc' && <p>Đối tác cấp mạng. Kiểm tra từng trụ trên VETC.</p>}
          {stations && !chargers.length && <p>Chưa có trạm phù hợp. Thử đổi mạng hoặc mở rộng phạm vi.</p>}
          {food && !meals.length && <p>Chưa có dữ liệu quán ăn trong phạm vi này.</p>}
          {selected.some(s => !stops.includes(s)) && <p>Vẫn hiển thị điểm đã chọn ngoài bộ lọc.</p>}
          {visible.map(stop => {
            const { point, km, offset } = stop
            const station = 'owner' in point
            const power = station ? stationMaxPower(point) : null
            const added = selected.includes(stop)
            return <article key={point.id} id={'trip-' + point.id} className={selection?.id === point.id ? 'focused' : ''}>
              <button className="trip-stop" onClick={() => setSelection({ id: point.id, origin: 'list' })}>
                <span className={station ? 'energy' : 'meal'}>{station ? <Zap size={17} /> : <Utensils size={16} />}</span>
                <span><small>Km {Math.round(km)} · Cách tuyến {formatKm(offset)}</small>
                  <strong>{point.name}</strong>
                  {station && <small>{point.brand}{power ? ' · ' + power + ' kW' : ''}{point.type === 'Chưa rõ' && ' · Hỏi trước khi vào'}</small>}
                  <small>{point.address || point.province}</small>
                </span>
              </button>
              <button className="trip-add" aria-label={(added ? 'Bỏ ' : 'Thêm ') + point.name}
                aria-pressed={added} disabled={!added && selected.length >= 3}
                onClick={() => setSelected(added ? selected.filter(s => s !== stop) : [...selected, stop].sort((a,b) => a.km - b.km))}>
                {added ? <Check size={18} /> : <Plus size={18} />}
              </button>
            </article>
          })}
        </div>
        <footer>
          <a className="trip-primary" target="_blank" rel="noreferrer" href={tripUrl(start,end,selected)}>
            <Navigation size={17} /> Google Maps · {selected.length}/3 điểm dừng
          </a>
        </footer>
      </>}
    </section>
    <div className="trip-map">
      <div ref={containerRef} className="map" aria-label="Bản đồ hành trình" />
      {mapError && <p className="map-fallback">{mapError}</p>}
      {route && <button onClick={() => { setSelection(null); setOverview(v => v + 1) }}>Toàn tuyến</button>}
    </div>
  </main>
}

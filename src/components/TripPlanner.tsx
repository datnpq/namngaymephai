import { tr, placeName } from '../i18n'
import { LanguageButton } from '../i18n/LanguageButton'
import { campStatus } from '../community/camping'
import { Tent } from 'lucide-react'
import { campCandidates, planNight, type CampNight } from '../utils/camping'
import { placeShareUrl } from '../utils/share'
import { matchesCharge } from '../utils/pillars'
import { Networks } from './Picker'
import { track } from '../analytics'
import { MountainSnow, Sailboat, Waves, Palmtree } from 'lucide-react'
import { BatteryFields } from './BatteryFields'
import { planBattery, presetBattery, validBattery, type Battery } from '../utils/battery'
import { tripNetwork } from '../utils/networks'
import { directionsUrl, nearbyPlaceSearchUrl } from '../utils/directions'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpDown, Check, LocateFixed, Navigation, Plus, Route, Utensils, Zap } from 'lucide-react'
import type { Place, Station, UserLocation } from '../types'
import { useMapLibre, type Selection } from '../hooks/useMapLibre'
import { useGeolocation } from '../hooks/useGeolocation'
import { useBackHandler } from '../native/back'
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
  { label: 'Phan Thiết', lat: 10.9289, lng: 108.1021 },
  { label: 'Đà Nẵng', lat: 16.064, lng: 108.223 },
  { label: 'Hà Nội', lat: 21.0286, lng: 105.8522 }
]

const samples = [
  { end: cities[1], Icon: MountainSnow },
  { end: cities[4], Icon: Sailboat },
  { end: cities[3], Icon: Palmtree },
  { end: cities[2], Icon: Waves }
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
    <label>{tr(label)}
      <input placeholder={tr("Nhập địa chỉ hoặc thành phố")} value={tr(point?.label) ?? text}
        onFocus={e => { setFocus(true); e.target.select() }}
        onChange={e => { pick(null); setText(e.target.value); setFocus(true) }}
        onKeyDown={e => {
          if (e.key === 'Enter' && matches.length === 1) choose(matches[0])
          if (e.key === 'Escape') setFocus(false)
        }} />
    </label>
    {focus && !point && <>
      <div className="cities">{matches.map(c => <button key={c.label} onClick={() => choose(c)}>{tr(c.label)}</button>)}</div>
      <AddressSuggest query={text} localMatchCount={0} onPickAnchor={choose} />
    </>}
  </div>
}

export interface TripDraft {
  start: AnchorPoint | null
  end: AnchorPoint | null
  battery: Battery
  carTouched: boolean
  acOnly: boolean
  radius: number
}

interface Props {
  stations: Station[] | null
  camps: Place[] | null
  food: Place[] | null
  location: UserLocation | null
  tumlum: boolean
  /** Dòng xe của tôi (nếu có trong bảng xe) để điền sẵn */
  preferredModel?: string
  initialNetwork: string
  miniEV: boolean
  /** Giữ những gì đã điền khi rời Lịch trình; nơi gọi sở hữu ref này. */
  draft: { current: TripDraft | null }
  onClose: () => void
}

export function TripPlanner({ stations, camps, food, location, tumlum, preferredModel, initialNetwork, miniEV, draft: kept, onClose }: Props) {
  const [battery, setBatteryState] = useState<Battery>(() => kept.current?.carTouched ? kept.current.battery : presetBattery(preferredModel))
  // Người dùng đã tự chọn xe trong Lịch trình (kể cả "Chỉ xem trạm và quán") thì không ghi đè nữa.
  const carTouched = useRef(kept.current?.carTouched ?? false)
  function setBattery(next: Battery) {
    track(next.model ? 'battery_apply' : 'battery_clear')
    carTouched.current = true
    setBatteryState(next)
  }
  // "Xe của tôi" có thể tới sau khi đã mở Lịch trình (đồng bộ hồ sơ, mở bằng ?trip=1).
  useEffect(() => {
    if (carTouched.current) return
    const next = presetBattery(preferredModel)
    if (next.model) setBatteryState(b => b.model === next.model ? b : next)
  }, [preferredModel])
  const [draft, setDraft] = useState(battery)
  const settings = useRef<HTMLDialogElement>(null)
  const [showCamp,setShowCamp] = useState(false)
  const [campType,setCampType] = useState('all')
  const [campRadius,setCampRadius] = useState(10)
  const [night,setNight] = useState<(CampNight & {original: RoutePreview}) | null>(null)
  const [drain,setDrain] = useState(10)
  const [manual, setManual] = useState(false)
  const invalid = !!battery.model && !validBattery(battery)
  const gps = useGeolocation()
  const here = location ? { ...location, label: 'Vị trí của tôi' } : null
  // Điểm "Vị trí của tôi" giữ từ lần trước có thể là chỗ cũ: dùng vị trí mới nhất.
  const fresh = (p: AnchorPoint | null) => here && p?.label === here.label ? here : p
  const [start, setStart] = useState<AnchorPoint | null>(kept.current ? fresh(kept.current.start) : here)
  const [end, setEnd] = useState<AnchorPoint | null>(fresh(kept.current?.end ?? null))
  const [route, setRoute] = useState<RoutePreview | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Mạng sạc theo xe đi trong Lịch trình, trừ khi người dùng tự chọn mạng ở đây.
  const [pickedNetwork, setPickedNetwork] = useState<string | null>(null)
  const network = pickedNetwork ?? tripNetwork(initialNetwork, battery.model)
  const widened = pickedNetwork === null && network !== initialNetwork
  const [acOnly, setAcOnly] = useState(kept.current?.carTouched ? kept.current.acOnly : miniEV)
  const [radius, setRadius] = useState(kept.current?.radius ?? 1)
  useEffect(() => {
    kept.current = { start, end, battery, carTouched: carTouched.current, acOnly, radius }
  }, [kept, start, end, battery, acOnly, radius])
  const [selected, setSelected] = useState<Stop[]>([])
  const [selection, setSelection] = useState<Selection | null>(null)
  // App: Back lùi từng lớp (bỏ chọn điểm dừng, rồi về màn nhập tuyến) trước khi đóng cả Lịch trình.
  useBackHandler(!!route, () => { request.current?.abort(); setNight(null); setRoute(null); setSelected([]); resetView() })
  useBackHandler(selection !== null, () => setSelection(null))
  const [overview, setOverview] = useState(0)
  const request = useRef<AbortController | null>(null)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (gps.location) setStart({ ...gps.location, label: 'Vị trí của tôi' })
  }, [gps.location])

  const nearby = useMemo(() => route && stations && food
    ? alongRoute(route.coordinates, [...(acOnly ? stations.filter(s => matchesCharge(s, 'ac')) : stations), ...food], route.distanceMeters / 1000)
    : [], [route, stations, food, acOnly])
  const brands = useMemo(() => [...new Set([
    ...nearby.flatMap(({ point }) => 'owner' in point ? [point.brand] : []),
    ...(['all', 'others', 'vetc'].includes(network) ? [] : [network])
  ])].sort(), [nearby, network])
  const options = useMemo(() => route && camps && showCamp && !night
    ? campCandidates(route,camps,campRadius,campType) : [],[route,camps,showCamp,night,campRadius,campType])
  const campStop = useMemo(() => night ? {point:night.site,km:night.before.distanceMeters/1000,offset:0} : null,[night])
  const overnight = useMemo(() => night && battery.model && stations && food
    ? planNight(night,acOnly ? stations.filter(s => matchesCharge(s,'ac')) : stations,food,battery,network,radius,drain)
    : null,[night,stations,food,acOnly,battery,network,radius,drain])
  const planEV = useMemo(() => overnight ?? (route && battery.model && stations && food
    ? planBattery(nearby, food, route.distanceMeters / 1000, battery, network, radius)
    : null), [overnight, route, stations, food, nearby, battery, network, radius])
  const automatic = manual ? null : planEV
  useEffect(() => {
    if (automatic) track('battery_plan', {
      plan_result: automatic.arrival === null ? 'incomplete' : automatic.charges.length ? 'charging' : 'direct',
      stop_count: automatic.charges.length
    })
  }, [automatic])
  const itinerary = [...(automatic ? automatic.charges.map(c => c.stop) : selected), ...(campStop ? [campStop] : [])]
    .sort((a,b)=>a.km-b.km)
  const stops = useMemo(() => {
    const leg = Math.max(2, Math.min(30, (route?.distanceMeters ?? 0) / 5000))
    const total = (route?.distanceMeters ?? 0) / 1000
    const margin = total >= 50 ? 5 : 0
    return suggestStops(nearby.filter(s => s.km >= margin && s.km <= total - margin), network, radius, leg)
  }, [nearby, network, radius, route])
  const visible = useMemo(() => {
    if (!automatic) return [...new Set([...selected, ...stops])].sort((a,b) => a.km - b.km)
    const recommended = automatic.charges.map(c => c.stop)
    // Các quán ven đường là lựa chọn thêm, không tự thay đổi tuyến tính pin.
    const foodStops = stops.filter(s => !('owner' in s.point) && s.km <= automatic.limit &&
      !automatic.charges.some(c => c.meal?.place.id === s.point.id))
    return [...recommended, ...foodStops]
  }, [automatic, selected, stops])
  const chargers = useMemo(() => visible.flatMap(s => 'owner' in s.point ? [s.point] : []), [visible])
  const meals = useMemo(() => visible.flatMap(s => 'owner' in s.point ? [] : [s.point]), [visible])
  const mapPlaces = useMemo(() => [...meals,...(campStop ? [campStop] : options).map(s=>s.point as Place)], [meals,campStop,options])
  const coords = useMemo(() => route?.coordinates.slice(), [route, overview])
  const { containerRef, mapError } = useMapLibre({
    trip: true, tumlum, mode: 'stations', stations: chargers, places: mapPlaces, routeCoords: coords,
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
    list.current?.closest('.trip-panel')?.scrollTo(0, 0)
    setOverview(v => v + 1)
  }

  async function viaCamp(site: Place) {
    if (!route || !start || !end || busy) return
    const ctrl = new AbortController()
    request.current = ctrl
    const timer = window.setTimeout(()=>ctrl.abort(),25000)
    setBusy(true)
    setError('')
    try {
      const via = {lat:site.lat,lng:site.lng,label:site.name}
      const [before, after] = await Promise.all([[start,via],[via,end]].map(([a,b]) =>
        fetchBestRoute('trip',a,b,{vehicle:'car',signal:ctrl.signal})))
      if (!before?.distanceMeters || !after?.distanceMeters || ctrl.signal.aborted) throw Error()
      setNight({site,before,after,original:route})
      setRoute({...before, coordinates:[...before.coordinates,...after.coordinates],
        distanceMeters:before.distanceMeters+after.distanceMeters,durationSeconds:before.durationSeconds+after.durationSeconds})
      setManual(false)
      setSelected([])
      resetView()
      track('camp_trip_add')
    } catch {
      setError('Chưa tính được đường qua bãi. Tuyến cũ được giữ lại.')
    } finally { clearTimeout(timer); setBusy(false) }
  }

  async function plan(a: AnchorPoint, b: AnchorPoint, sample = false) {
    track(sample ? 'trip_sample' : 'trip_custom')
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
      setManual(false)
      setNight(null)
      setRoute(result)
      track('trip_planned', { distance_km: Math.round(result.distanceMeters / 1000) })
      setPickedNetwork(null)
      setSelected([])
      resetView()
    } catch {
      track('trip_error')
      setError('Chưa tìm được đường ô tô. Kiểm tra kết nối hoặc thử địa chỉ khác.')
    } finally {
      clearTimeout(timer)
      setBusy(false)
    }
  }

  useEffect(() => {
    if (route) list.current?.closest('.trip-panel')?.scrollTo(0, 0)
  }, [route])

  const trip = route && start && end
  return <main className={trip ? 'trip planned' : 'trip'} data-theme={tumlum ? 'tumlum' : 'classic'}>
    <section className="trip-panel">
      <header>
        <button className="trip-back" onClick={onClose}><ArrowLeft size={17} /> {tr("Bản đồ")}</button>
        <LanguageButton />
        {trip && <button onClick={() => { request.current?.abort(); setNight(null); setRoute(null); setSelected([]); resetView() }}>{tr("Đổi tuyến")}</button>}
      </header>
      {!route || !start || !end ? <fieldset disabled={busy || gps.locating}>
        <h1><Route /> {tr("Lên lịch trình")}</h1>
        <p>{tr("Tìm trạm sạc ô tô, quán ăn và bãi camping dọc tuyến.")}</p>
        <Endpoint label="Đi từ" point={start} pick={setStart} />
        <div className="trip-tools">
          <button onClick={() => { track('trip_locate'); gps.locate() }}><LocateFixed size={16} /> {tr(gps.locating ? 'Đang định vị…' : 'Vị trí của tôi')}</button>
          <button disabled={!start || !end} onClick={() => { setStart(end); setEnd(start) }}>
            <ArrowUpDown size={15} /> {tr("Đảo chiều")}
          </button>
        </div>
        <Endpoint label="Đến" point={end} pick={setEnd} />
        {(error || gps.error) && <p role="alert">{tr(error || gps.error)}</p>}
        <BatteryFields value={battery} change={setBattery} />
        <label className="camp-check"><input type="checkbox" checked={showCamp} onChange={e=>setShowCamp(e.target.checked)} />
          <Tent size={18} /> {tr("Tìm bãi camping dọc tuyến")}
        </label>
        {miniEV && <label className="trip-ac">
          <input type="checkbox" checked={acOnly} onChange={e => setAcOnly(e.target.checked)} />
          {tr("Mini EV · Chỉ gợi ý điểm có AC")}
        </label>}
        <button className="trip-primary" disabled={!start || !end || invalid} onClick={() => start && end && plan(start, end)}>
          {tr(busy ? 'Đang tìm đường…' : 'Tìm điểm dừng')}
        </button>
        <div className="trip-samples">
          <h2>{tr("Thử tuyến từ TP.HCM")}</h2>
          <div>{samples.map(({ end: destination, Icon }) =>
            <button key={destination.label} disabled={invalid} onClick={() => plan(cities[0], destination, true)}
              aria-label={tr('TP.HCM') + ' → ' + destination.label}>
              <Icon size={21} /> {tr(destination.label)}
            </button>
          )}</div>
        </div>
      </fieldset> : <>
        <div className="trip-summary">
          <h1>{tr(start.label)} → {tr(end.label)}</h1>
          <strong>{tr(formatRouteSummary(route.distanceMeters, route.durationSeconds))}</strong>
          <p aria-live="polite">{tr(!stations || !food ? 'Đang tìm điểm dừng…' : automatic ?
            automatic.charges.length + ' lần sạc' + (automatic.arrival === null ? ' · Thiếu trạm' : ' · Còn ' + automatic.arrival + '% khi đến') :
            chargers.length + ' trạm sạc · ' + meals.length + ' quán ăn gợi ý')}</p>
          <div className="trip-tools ev-tools">
            <button onClick={() => { setDraft(battery); settings.current?.showModal() }}>
              <Zap size={15} />{battery.model ? tr(battery.model === 'custom' ? 'Xe khác' : battery.model) + ' · ' + battery.start + '%' : tr('Chọn xe và pin')}
            </button>
            {planEV && <button onClick={() => { track(manual ? 'trip_auto' : 'trip_manual'); setManual(!manual); resetView() }}>{tr(manual ? 'Theo pin' : 'Tự chọn')}</button>}
          </div>
          <dialog ref={settings} className="ev-dialog">
            <BatteryFields value={draft} change={setDraft} />
            <div className="trip-tools">
              <button onClick={() => settings.current?.close()}>{tr("Hủy")}</button>
              <button disabled={!!draft.model && !validBattery(draft)} onClick={() => {
                if (draft.model !== battery.model) setPickedNetwork(null)
                setBattery(draft); setManual(false); resetView(); settings.current?.close()
              }}>{tr("Tính lại")}</button>
            </div>
          </dialog>
          <div className="trip-tools">
            <Networks brands={brands} value={network} vetc
              onChange={v => { track('trip_filter', { charging_network: v }); setPickedNetwork(v); resetView() }} />
            <select aria-label={tr("Khoảng cách tới tuyến")} value={radius} onChange={e => { track('trip_radius', { radius_km: +e.target.value }); setRadius(+e.target.value); resetView() }}>
              {[0.5,1,3].map(r => <option value={r} key={r}>{tr("Cách tuyến ≤")} {r < 1 ? '500 m' : r + ' km'}</option>)}
            </select>
          </div>
        </div>
        <div className="trip-stops" ref={list}>
          <section className="camp-trip">
            {!night && <button className="camp-toggle" aria-expanded={showCamp} onClick={()=>{
              setShowCamp(!showCamp); track('camp_trip_toggle',{enabled:!showCamp})
            }}><Tent size={17} /> {tr(showCamp ? 'Thu gọn camping' : 'Tìm bãi camping dọc tuyến')}</button>}
            {showCamp && !night && <>
              <div className="camp-picks">
                <select aria-label={tr("Kiểu camping")} value={campType} onChange={e=>setCampType(e.target.value)}>
                  <option value="all">{tr("Mọi loại bãi")}</option>
                  <option value="tent">{tr("Tham khảo dựng lều")}</option>
                  <option value="car">{tr("Tham khảo ngủ xe")}</option>
                  {['Glamping','Bãi RV','Dã ngoại tự nhiên','Chỗ đậu xe','Nhà vệ sinh','Ngủ trong xe','Lều qua đêm'].map(t=>
                    <option key={t} value={t}>{tr(['Ngủ trong xe','Lều qua đêm'].includes(t) ? '2+ xác nhận · ' : '')}{tr(t)}</option>)}
                </select>
                <select aria-label={tr("Khoảng cách bãi tới tuyến")} value={campRadius} onChange={e=>setCampRadius(+e.target.value)}>
                  {[3,10,20].map(km=><option value={km} key={km}>≤ {km} km</option>)}
                </select>
              </div>
              <p role="status">{tr(busy ? 'Đang tính lại đường qua bãi…' : !camps ? 'Đang tải bãi…' : !camps.length ? 'Không tải được dữ liệu camping.' :
                options.length ? options.length + ' điểm tham khảo, tính theo đường thẳng. Hỏi chủ bãi về lối vào và quyền qua đêm.' :
                'Chưa tìm thấy bãi phù hợp. Thử tăng khoảng cách hoặc đổi loại bãi.')}</p>
              {error && <p role="alert">{tr(error)}</p>}
              {selected.length>0 && <p>{tr("Thêm bãi sẽ tính lại tuyến và bỏ các điểm dừng tự chọn.")}</p>}
              <div className="camp-options">
                {options.map(s=>{
                  const c = s.point as Place
                  return <div key={c.id} id={'trip-'+c.id} className={selection?.id===c.id ? 'camp-focus' : ''}>
                    <button className="camp-locate" onClick={()=>setSelection({id:c.id,origin:'list'})}>
                      <small>Km {Math.round(s.km)} {tr("· Cách tuyến")} {tr(formatKm(s.offset))}</small>
                      <strong>{placeName(c)}</strong>
                      <small>{tr("Lều:")} {tr(c.noTent ? 'Không' : campStatus(c.campFacts,'tent'))} {tr("· Ngủ xe:")} {tr(campStatus(c.campFacts,'sleeping'))}</small>
                      {c.campFacts && <small>{tr("Đỗ qua đêm:")} {tr(campStatus(c.campFacts,'parking'))}</small>}
                      <small>{tr(c.tags?.[0])} · {c.province} · {tr(c.charger ? 'Trạm sạc cách '+formatKm(c.charger.km) : 'Chưa rõ trạm gần nhất')}</small>
                    </button>
                    <div className="camp-actions"><a href={placeShareUrl(c)} target="_blank" rel="noreferrer">{tr("Xem điều kiện ↗")}</a>
                      <button disabled={busy} onClick={()=>viaCamp(c)}>{tr("Đi qua bãi")}</button></div>
                  </div>
                })}
              </div>
            </>}
            {night && <div id={'trip-'+night.site.id}>
              <b>{tr("⛺ Nghỉ tại")} {placeName(night.site)} · Km {Math.round(night.before.distanceMeters/1000)}</b>
              <p>{tr("Đường ô tô có thể chỉ tới lối vào. Xác nhận với chủ bãi trước khi đi.")}</p>
              {automatic && overnight && <>
                <label>{tr("Pin dùng qua đêm (tự ước tính)")}
                  <select value={drain} onChange={e=>setDrain(+e.target.value)}>
                    {[0,5,10,15,20,25,30,40,50].map(n=><option key={n} value={n}>{n}%</option>)}
                  </select>
                </label>
                <p role="status">{tr(overnight.atCamp===null ? 'Chưa tìm được phương án đủ pin tới bãi.' :
                  'Đến bãi ' + overnight.atCamp + '% → Sáng hôm sau ' + overnight.morning + '%. Không tính sạc tại bãi.')}</p>
                {overnight.morning!==null && overnight.morning<=battery.reserve &&
                  <strong>{tr("Pin sáng hôm sau không vượt mức dự phòng. Cần sạc thêm trước khi nghỉ hoặc đổi bãi.")}</strong>}
              </>}
              <div className="camp-actions"><a target="_blank" rel="noreferrer" href={placeShareUrl(night.site)}>{tr("Xem bãi ↗")}</a>
                <a target="_blank" rel="noreferrer" href={directionsUrl(night.site)}>{tr("Chỉ đường")}</a>
                <button onClick={()=>{setRoute(night.original);setNight(null);setSelected([]);resetView()}}>{tr("Bỏ bãi")}</button>
              </div>
            </div>}
          </section>
          {automatic && <div className="energy-summary" role="status">
            {automatic.arrival === null ? <strong>{tr(battery.start <= battery.reserve ?
              'Cần sạc trước khi xuất phát.' :
              'Chưa đủ trạm để tới đích. Dự kiến chạm mức dự phòng ở km ' + Math.floor(automatic.limit) + '. Thử mở rộng phạm vi hoặc đổi mạng.')}</strong> :
              <strong>{tr(automatic.charges.length ? 'Sạc đến ' + battery.target + '% mỗi lần · Giữ lại ' + battery.reserve + '%' : 'Dự kiến đủ pin cho hành trình, không cần sạc.')}</strong>}
            {automatic.arrival === null && radius < 3 && battery.start > battery.reserve &&
              <button className="radius-retry" onClick={() => { setRadius(3); resetView() }}>
                {tr("Tìm lại trong 3 km")}
              </button>}
            {automatic.arrival === null && network !== 'all' && battery.start > battery.reserve &&
              <button className="radius-retry" onClick={() => { setPickedNetwork('all'); resetView() }}>
                {tr("Thử mọi mạng sạc")}
              </button>}
            <small>{tr("Tầm chạy")} {battery.range} {tr("km. Chưa tính độ dốc và đường vòng thực tế. Kiểm tra giắc, quyền vào và tình trạng trụ.")}</small>
            {!!meals.length && <small>{tr(meals.length + ' quán ven đường để tham khảo, chưa tính vào lộ trình sạc.')}</small>}
            {!battery.model.startsWith('VinFast') && <small>{tr("Đã loại trạm VinFast cho xe này.")}</small>}
            {widened && battery.model.startsWith('VinFast') && <small>{tr("Xe VinFast nên tìm cả trạm VinFast, không theo bộ lọc \"Ngoài VinFast\" trên bản đồ.")}</small>}
          </div>}
          {!automatic && <p>{tr(manual && 'Tự chọn không tính lại pin. ')}{tr("Khoảng cách theo đường thẳng tới tuyến. Kiểm tra lối vào và khả năng sạc.")}</p>}
          {acOnly && <p>{tr("Đang lọc AC cho Mini EV. Hỏi trước về ổ cắm 220 V.")} <button onClick={() => { setAcOnly(false); resetView() }}>{tr("Bỏ lọc AC")}</button></p>}
          {network === 'vetc' && <p>{tr("Đối tác cấp mạng. Kiểm tra từng trụ trên VETC.")}</p>}
          {!automatic && stations && !chargers.length && <p>{tr("Chưa có trạm phù hợp. Thử đổi mạng hoặc mở rộng phạm vi.")}</p>}
          {!automatic && food && !meals.length && <p>{tr("Chưa có dữ liệu quán ăn trong phạm vi này.")}</p>}
          {!automatic && selected.some(s => !stops.includes(s)) && <p>{tr("Vẫn hiển thị điểm đã chọn ngoài bộ lọc.")}</p>}
          {visible.map((stop, index) => {
            const charge = automatic?.charges.find(c => c.stop === stop)
            const { point, km, offset } = stop
            const station = 'owner' in point
            const power = station ? stationMaxPower(point) : null
            const added = selected.includes(stop)
            return <Fragment key={point.id + '-' + index}>
              {automatic && index === chargers.length && <h2 className="food-title">{tr("Quán ăn dọc tuyến")}</h2>}
              <article id={'trip-' + point.id} className={(selection?.id === point.id ? 'focused ' : '') + (charge ? 'charge-stop' : '')}>
              <button className="trip-stop" onClick={() => setSelection({ id: point.id, origin: 'list' })}>
                <span className={station ? 'energy' : 'meal'}>{station ? <Zap size={17} /> : <Utensils size={16} />}</span>
                <span><small>Km {Math.round(km)} {tr("· Cách tuyến")} {tr(formatKm(offset))}</small>
                  <strong>{point.name}</strong>
                  {charge && <b className="soc">{tr('Đến trạm')} {charge.arrival}{tr("% → Sạc đến")} {battery.target}%</b>}
                  {station && <small>{point.brand}{power ? ' · ' + power + ' kW' : ''}{tr(point.type === 'Chưa rõ' && ' · Hỏi trước khi vào')}</small>}
                  <small>{point.address || point.province}</small>
                </span>
              </button>
              {charge ? <>
                <a className="charge-go" href={directionsUrl(point)} aria-label={tr('Chỉ đường tới ') + point.name} target="_blank" rel="noreferrer"><Navigation size={18} /></a>
                {charge.meal ? <a className="meal-link" target="_blank" rel="noreferrer" href={directionsUrl(charge.meal.place)}>
                  <Utensils size={15} /> {charge.meal.place.name} {tr("· cách trạm")} {tr(formatKm(charge.meal.distance))} ↗
                </a> : <a className="meal-link" target="_blank" rel="noreferrer" href={nearbyPlaceSearchUrl(point, 'Quán ăn')}>
                  <Utensils size={15} /> {tr("Tìm quán quanh trạm trên Google Maps ↗")}
                </a>}
              </> : automatic ? <a className="charge-go" href={directionsUrl(point)} aria-label={tr('Chỉ đường tới ') + point.name} target="_blank" rel="noreferrer"><Navigation size={18} /></a> : <button className="trip-add" aria-label={tr(added ? 'Bỏ ' : 'Thêm ') + point.name}
                aria-pressed={added} disabled={!added && itinerary.length >= 3}
                onClick={() => {
                  track(added ? 'trip_remove_stop' : 'trip_add_stop', { content_type: station ? 'station' : 'food' })
                  setSelected(added ? selected.filter(s => s !== stop) : [...selected, stop].sort((a,b) => a.km - b.km)) }}>
                {added ? <Check size={18} /> : <Plus size={18} />}
              </button>}
            </article></Fragment>
          })}
        </div>
        <footer>
          {automatic && (automatic.arrival === null || itinerary.length > 3) ?
            <strong>{tr(automatic.arrival === null ? 'Chưa có lộ trình đủ pin' : 'Mở từng chặng bằng mũi tên ở mỗi trạm')}</strong> :
            <a className="trip-primary" target="_blank" rel="noreferrer" href={tripUrl(start,end,itinerary)}>
              <Navigation size={17} /> Google Maps · {tr(itinerary.length + (automatic ? night ? ' điểm dừng' : ' trạm sạc' : '/3 điểm dừng'))}
            </a>}
        </footer>
      </>}
    </section>
    <div className="trip-map">
      <div ref={containerRef} className="map" aria-label={tr("Bản đồ hành trình")} />
      {mapError && <p className="map-fallback">{tr(mapError)}</p>}
      {route && <button onClick={() => { setSelection(null); setOverview(v => v + 1) }}>{tr("Toàn tuyến")}</button>}
    </div>
  </main>
}

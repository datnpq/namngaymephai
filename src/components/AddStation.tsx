import { tr } from '../i18n'
import { useModalFocus } from '../hooks/useModalFocus'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import maplibregl from 'maplibre-gl'
import { LocateFixed, MapPin, Sparkles, X } from 'lucide-react'
import type { Station, UserLocation } from '../types'
import { useBackHandler } from '../native/back'
import { newStationReward, POINTS, type Current } from '../community/rules'
import {
  DAILY_SUBMISSION_LIMIT,
  LIMITS,
  SAME_PLACE_METERS,
  SUBMISSION_BRANDS,
  validateSubmission,
  type StationSubmission
} from '../community/submissions'
import { stationsAround } from '../data/communityStations'
import { LIGHT_STYLE_URL, lastViewport, VIETNAM_CENTER } from '../hooks/useMapLibre'
import { WEB_ORIGIN } from '../platform'
import { BrandBadge } from './BrandBadge'

// Ghim chỉ đáng tin khi đã phóng đủ gần để thấy từng con đường.
const MIN_PIN_ZOOM = 15
const PIN_ZOOM = 17

interface AddStationProps {
  signedIn: boolean
  signInBusy: boolean
  signInError: string | null
  onSignIn: () => void
  stations: Station[] | null
  location: UserLocation | null
  locating: boolean
  locationError: string | null
  onLocate: () => void
  onSubmit: (submission: StationSubmission) => Promise<unknown>
  /** "Đúng trạm này rồi": sang trạm đã có và mở form báo số trụ. */
  onOpenExisting: (stationId: string) => void
  onClose: () => void
}

// "Báo trạm mới": đặt ghim, điền thông tin, so với trạm đã có quanh đó rồi mới gửi đi chờ duyệt.
export function AddStation(props: AddStationProps) {
  const { signedIn, signInBusy, signInError, onSignIn, stations, location, locating, locationError, onLocate, onSubmit, onOpenExisting, onClose } = props
  const [pin, setPin] = useState<UserLocation | null>(null)
  const [name, setName] = useState('')
  const [brand, setBrand] = useState('')
  const [address, setAddress] = useState('')
  const [pillars, setPillars] = useState('')
  const [maxKw, setMaxKw] = useState('')
  const [current, setCurrent] = useState<Current | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Khác null: đang hỏi "có phải một trong các trạm này không".
  const [asking, setAsking] = useState<{ submission: StationSubmission; nearby: ReturnType<typeof stationsAround> } | null>(null)

  const modal = useModalFocus()
  const touched = Boolean(name || address || note)
  useEffect(() => {
    // Đã gõ dở thì Esc không làm mất nội dung; vẫn đóng được bằng nút X.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !touched && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, touched])
  // Nút Back của Android: cùng quy tắc với Esc.
  useBackHandler(touched || busy, () => {})

  async function send(submission: StationSubmission) {
    setBusy(true)
    setError(null)
    try {
      await onSubmit(submission)
    } catch (err) {
      setAsking(null)
      setError(err instanceof Error ? err.message : 'Chưa gửi được, thử lại sau.')
    } finally {
      setBusy(false)
    }
  }

  function check(event: FormEvent) {
    event.preventDefault()
    if (busy || !stations) return
    if (!pin) return setError('Phóng to bản đồ và đặt ghim đúng chỗ trạm nhé')
    const submission = validateSubmission({
      ...pin, name, brand, address, current, note,
      pillars: pillars === '' ? null : Number(pillars),
      maxKw: maxKw === '' ? null : Number(maxKw)
    })
    if (typeof submission === 'string') return setError(submission)
    setError(null)
    const nearby = stationsAround(pin, stations)
    if (nearby.length) setAsking({ submission, nearby })
    else void send(submission)
  }

  return (
    <div ref={modal} className="cm-backdrop" role="dialog" aria-modal="true" aria-labelledby="as-title">
      <div className="cm-modal vp-modal">
        <button type="button" className="cm-close" aria-label={tr("Đóng")} onClick={onClose}>
          <X size={18} />
        </button>
        <div className="vp-head">
          <p className="cm-kicker">{tr("Góp cho bản đồ")}</p>
          <h2 id="as-title">{tr(asking ? 'Có phải trạm này không?' : 'Báo trạm mới')}</h2>
          <p>
            {asking
              ? `${tr('Trong vòng')} ${SAME_PLACE_METERS} ${tr('m quanh ghim đã có trạm trên bản đồ.')}`
              : `${tr('Trạm hiện lên bản đồ sau khi được duyệt, lúc đó bạn nhận')} ${brand
                ? `+${newStationReward(brand)} ${tr('điểm')}` : `+${POINTS.newStationOther} ${tr('điểm (trạm VinFast: +')}${POINTS.newStation})`}.`}
          </p>
        </div>

        {!signedIn ? (
          <div className="vp-body as-signin">
            <p>{tr("Đăng nhập để báo trạm, theo dõi việc duyệt và nhận điểm.")}</p>
            <button type="button" className="community-cta" onClick={onSignIn} disabled={signInBusy}>
              <Sparkles size={15} aria-hidden="true" /> {tr(signInBusy ? 'Đang đăng nhập…' : 'Đăng nhập để báo trạm')}
            </button>
            {signInError && <p className="community-form__error" role="alert">{tr(signInError)}</p>}
          </div>
        ) : (
          <>
          {asking && (
            <>
              <ul className="vp-body cm-reports as-nearby">
                {asking.nearby.map(({ station, meters }) => (
                  <li key={station.id}>
                    <button type="button" disabled={busy} onClick={() => onOpenExisting(station.id)}>
                      <BrandBadge brand={station.brand} size="sm" />
                      <span>{station.name}</span>
                      <small>{tr("Cách ghim")} {meters} m · {station.address || station.province}</small>
                      <em>{tr(station.pillars.length ? 'Đúng trạm này, mở xem' : 'Đúng trạm này, báo số trụ & kW')}</em>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="vp-actions">
                <button type="button" className="vp-clear" disabled={busy} onClick={() => setAsking(null)}>{tr("Sửa lại")}</button>
                <button type="button" className="community-cta" disabled={busy} onClick={() => send(asking.submission)}>
                  {tr(busy ? 'Đang gửi…' : 'Không, đây là trạm khác')}
                </button>
              </div>
            </>
          )}
          {/* Giữ form (và bản đồ ghim) khi đang hỏi, để bấm "Sửa lại" không mất gì. */}
          <form className="as-form" onSubmit={check} hidden={Boolean(asking)} noValidate>
            <div className="vp-body community-form">
              <PinMap location={location} locating={locating} locationError={locationError} onLocate={onLocate} onPin={setPin} />

              <label className="community-form__row">
                <span>{tr("Tên trạm")}</span>
                <input className="as-input" value={name} maxLength={LIMITS.name[1]} autoComplete="off"
                  placeholder={tr("Ví dụ: Trạm sạc bãi xe Lê Lai")} onChange={(e) => setName(e.target.value)} />
              </label>
              <label className="community-form__row">
                <span>{tr("Mạng sạc")}</span>
                <select className="as-input" value={brand} onChange={(e) => setBrand(e.target.value)}>
                  <option value="" disabled>{tr("Chọn mạng sạc")}</option>
                  {SUBMISSION_BRANDS.map((b) => <option key={b.key} value={b.key}>{tr(b.name)}</option>)}
                </select>
              </label>
              <label className="community-form__row">
                <span>{tr("Địa chỉ")}</span>
                <input className="as-input" value={address} maxLength={LIMITS.address[1]} autoComplete="off"
                  placeholder={tr("Số nhà, đường, phường, tỉnh thành")} onChange={(e) => setAddress(e.target.value)} />
              </label>

              <div className="as-pair">
                <label className="community-form__row">
                  <span>{tr("Số trụ")} <small>{tr("(nếu biết)")}</small></span>
                  <input className="as-input" type="number" inputMode="numeric" min={1} max={50} value={pillars}
                    onChange={(e) => setPillars(e.target.value)} />
                </label>
                <label className="community-form__row">
                  <span>{tr("kW lớn nhất")} <small>{tr("(nếu biết)")}</small></span>
                  <input className="as-input" type="number" inputMode="decimal" min={3} max={400} step="any" value={maxKw}
                    onChange={(e) => setMaxKw(e.target.value)} />
                </label>
              </div>
              <fieldset className="community-form__row">
                <legend>{tr("Loại dòng")} <small>{tr("(nếu biết)")}</small></legend>
                <div className="community-presets">
                  {(['AC', 'DC', 'AC+DC'] as Current[]).map((c) => (
                    <button type="button" key={c} aria-pressed={current === c} onClick={() => setCurrent(current === c ? null : c)}>
                      {tr(c === 'AC+DC' ? 'Cả hai' : c)}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="community-form__row">
                <span>{tr("Ghi chú cho người duyệt")} <small>{tr("(không hiện công khai)")}</small></span>
                <textarea className="as-input" rows={2} value={note} maxLength={LIMITS.note}
                  placeholder={tr("Ví dụ: trong hầm B2, gửi xe có phí")} onChange={(e) => setNote(e.target.value)} />
              </label>
              <p className="community-form__hint">
                {tr("Chỉ báo trạm bạn tận mắt thấy hoặc biết chắc. Tên và địa chỉ trạm hiện công khai sau khi duyệt, không kèm tên bạn, nên đừng ghi số điện thoại hay thông tin riêng. Tối đa")} {DAILY_SUBMISSION_LIMIT} {tr("trạm mỗi ngày.")}{' '}
                <a href={`${WEB_ORIGIN}/dieu-khoan/`} target="_blank" rel="noopener">{tr("Điều khoản")}</a>
              </p>
              {error && <p className="community-form__error" role="alert">{tr(error)}</p>}
            </div>
            <div className="vp-actions">
              <button type="submit" className="community-cta" disabled={busy || !stations}>
                {tr(busy ? 'Đang gửi…' : stations ? 'Gửi để duyệt' : 'Đang tải dữ liệu trạm…')}
              </button>
            </div>
          </form>
          </>
        )}
      </div>
    </div>
  )
}

interface PinMapProps {
  location: UserLocation | null
  locating: boolean
  locationError: string | null
  onLocate: () => void
  /** Tâm bản đồ, hoặc null khi chưa phóng đủ gần để ghim cho đúng. */
  onPin: (pin: UserLocation | null) => void
}

// Ghim cố định ở giữa, người dùng kéo bản đồ bên dưới (dễ hơn kéo ghim bằng ngón tay).
function PinMap({ location, locating, locationError, onLocate, onPin }: PinMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const onPinRef = useRef(onPin)
  onPinRef.current = onPin
  const [pin, setPin] = useState<UserLocation | null>(null)
  const [failed, setFailed] = useState(false)
  const [asked, setAsked] = useState(false)
  const waiting = useRef(false)
  const initial = useRef(location)

  function place(next: UserLocation | null) {
    setPin(next)
    onPinRef.current(next)
  }

  useEffect(() => {
    if (!containerRef.current) return
    const seen = lastViewport.current
    // Đang xem gần một chỗ trên bản đồ chính thì bắt đầu từ đó; không thì từ vị trí đã biết.
    const start = seen && seen.zoom >= 13 ? { center: seen.center, zoom: Math.max(seen.zoom, MIN_PIN_ZOOM) }
      : initial.current ? { center: [initial.current.lng, initial.current.lat] as [number, number], zoom: PIN_ZOOM }
        : seen ?? { center: VIETNAM_CENTER, zoom: 5 }
    let map: maplibregl.Map
    try {
      map = new maplibregl.Map({
        container: containerRef.current, style: LIGHT_STYLE_URL, ...start,
        attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false,
        pixelRatio: Math.min(window.devicePixelRatio || 1, 2)
      })
    } catch {
      setFailed(true)
      return
    }
    mapRef.current = map
    map.touchZoomRotate.disableRotation()
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    const read = () => {
      const { lat, lng } = map.getCenter()
      place(map.getZoom() >= MIN_PIN_ZOOM ? { lat, lng } : null)
    }
    map.on('moveend', read)
    read()
    return () => {
      mapRef.current = null
      map.remove()
    }
  }, [])

  useEffect(() => {
    if (!waiting.current || !location) return
    waiting.current = false
    if (mapRef.current) mapRef.current.jumpTo({ center: [location.lng, location.lat], zoom: PIN_ZOOM })
    else place({ lat: location.lat, lng: location.lng })
  }, [location])

  return (
    <div className="community-form__row">
      <span>{tr("Vị trí trạm")}</span>
      {failed ? (
        <p className="community-form__hint">{tr("Trình duyệt không vẽ được bản đồ. Bạn vẫn ghim được bằng vị trí hiện tại khi đang đứng ở trạm.")}</p>
      ) : (
        <div className="as-map">
          <div ref={containerRef} className="as-map__canvas" role="application" aria-label={tr("Bản đồ đặt ghim, kéo hoặc dùng phím mũi tên để di chuyển")} />
          <MapPin className="as-map__pin" size={38} strokeWidth={2} aria-hidden="true" />
        </div>
      )}
      <button type="button" className="as-locate" disabled={locating}
        onClick={() => { waiting.current = true; setAsked(true); onLocate() }}>
        <LocateFixed size={15} strokeWidth={2.3} aria-hidden="true" /> {tr(locating ? 'Đang định vị…' : 'Dùng vị trí của tôi')}
      </button>
      <span className={`as-map__state ${pin ? 'is-ok' : ''}`} role="status">
        {tr(asked && locationError && !locating ? locationError
          : pin ? `Ghim: ${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}`
            : failed ? 'Chưa có ghim' : 'Phóng to và kéo bản đồ để ghim nằm đúng chỗ trạm')}
      </span>
    </div>
  )
}

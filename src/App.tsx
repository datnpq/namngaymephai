import { BusinessPanel, useListings } from './components/Business'
import { pilot } from './community/pilot'
import { pilotTag } from './community/business'
import { LanguageButton } from './i18n/LanguageButton'
import { tr, locale, language, englishLabel } from './i18n'
import { isVetcPartner } from './utils/networks'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { TripPlanner, type TripDraft } from './components/TripPlanner'
import './styles/trip.css'
import './styles/community.css'
import './styles/mobile.css'
import './styles/desktop.css'
import { release, showRelease } from './release'
import './styles/motion.css'
import { House, ChevronUp, ChevronDown, Route, Download, Palette, RotateCcw, Smartphone, WifiOff, Zap } from 'lucide-react'
import type {
  AppMode,
  Place,
  PlaceFilter,
  Station,
  StationFilter,
  StationsData,
  UserLocation
} from './types'
import { fetchStations } from './data/stations'
import { ModeTabs, placeUnits } from './components/ModeTabs'
import { fetchPlaces } from './data/places'
import { formatKm, haversineKm } from './utils/distance'
import { matchesCharge, stationMaxPower } from './utils/pillars'
import { normalizeText } from './utils/text'
import { BottomNav, type NavTab } from './components/mobile/BottomNav'
import { MePage } from './components/mobile/MePage'
import { useGeolocation } from './hooks/useGeolocation'
import { LocationHelp } from './components/LocationHelp'
import { browserProblem, type LocationProblem } from './utils/locationProblem'
import { useIsMobile } from './hooks/useIsMobile'
import { useSettledQuery } from './hooks/useSettledQuery'
import { useAppLinks, useBackHandler } from './native/back'
import type { AppLink } from './native/links'
import { useSavedStations } from './hooks/useSavedStations'
import { useAuth } from './hooks/useAuth'
import { AccountButton, SignInChooser } from './components/AccountButton'
import { canSignInWithApple } from './firebase'
import { CommunityProfile } from './components/CommunityProfile'
import { CommunityReport } from './components/CommunityReport'
import { useCommunity } from './hooks/useCommunity'
import { forgetCommunityCache, sendSubmission } from './community/api'
import { newStationReward, POINTS } from './community/rules'
import type { StationSubmission } from './community/submissions'
import { isCommunityStationId, withCommunityStations } from './data/communityStations'
import { isNative, nativePlatform } from './platform'
import { showsAppDirectory } from './utils/chargingApps'
import { readStoredVehicle, readUnsentVehicle, sameChoice, useVehicle, writeUnsentVehicle, type UnsentVehicle } from './hooks/useVehicle'
import { NetworkScope } from './components/NetworkScope'
import { VehiclePicker } from './components/VehiclePicker'
import { ChargingAppsModal } from './components/ChargingAppsModal'
import { defaultScope, inScope, isVinFastNetwork, vehicleById } from './community/vehicles'
import { track } from './analytics'
import { deletionDoneMessage } from './accountDeletion'
import { usePwaInstall } from './hooks/usePwaInstall'
import type { Selection } from './hooks/useMapLibre'
import {
  fetchBestRoute,
  isRoutingConfigured,
  type AnchorPoint,
  type RoutePreview
} from './utils/navigation'
import { MapView } from './components/MapView'
import { FilterBar, RADIUS_OPTIONS } from './components/FilterBar'
import { PlaceFilterBar } from './components/PlaceFilterBar'
import { StatsBar } from './components/StatsBar'
import { StationList } from './components/StationList'
import { CampPanel } from './components/CampPanel'
import { supported, type CampFacts } from './community/camping'
import { request as communityRequest } from './community/api'
import { PlaceList } from './components/PlaceList'
import { ChargeVisits } from './components/ChargeVisits'
import { StationDetail } from './components/StationDetail'
import { PlaceDetail } from './components/PlaceDetail'
import { MobileTopBar } from './components/mobile/MobileTopBar'
import { MobileSheet, type SheetSnap } from './components/mobile/MobileSheet'
import { InstallGuideModal } from './components/mobile/InstallBanner'

// Chỉ tải khi mở form, không làm nặng lần mở app đầu.
const AddStation = lazy(() => import('./components/AddStation').then((m) => ({ default: m.AddStation })))

const DEFAULT_STATION_FILTER: StationFilter = {
  query: '',
  country: 'all',
  type: 'all',
  vehicle: 'all',
  brand: 'all',
  venueBrand: 'all',
  vetcPartner: false,
  province: 'all',
  charge: 'all',
  onlySaved: false,
  onlyWithPower: false,
  sort: 'auto',
  network: 'all'
}

const DEFAULT_PLACE_FILTER: PlaceFilter = {
  query: '',
  country: 'all',
  province: 'all',
  tag: 'all',
  nearStationOnly: false,
  hasHoursOnly: false
}

function parseInitialMode(): AppMode {
  const m = new URLSearchParams(window.location.search).get('mode')
  if (m === 'cafes' || m === 'food' || m === 'fuel' || m === 'swap' || m === 'camping') return m
  return 'stations'
}

const THEME_KEY = 'nnmp.theme'

// Lựa chọn "Gần tôi" và bán kính sống qua lần tải lại trang trong cùng phiên (ví dụ WebView của
// app bị iOS tải lại khi thiếu bộ nhớ). Không lưu tọa độ: mở lại thì định vị lại.
const NEAR_ME_KEY = 'nnmp.nearMe'
function readNearMeSession(): { on: boolean; km: number } {
  try {
    const raw = JSON.parse(sessionStorage.getItem(NEAR_ME_KEY) ?? 'null') as { on?: unknown; km?: unknown } | null
    const km = RADIUS_OPTIONS.find((r) => r === raw?.km) ?? RADIUS_OPTIONS[0]
    return { on: raw?.on === true, km }
  } catch {
    return { on: false, km: RADIUS_OPTIONS[0] }
  }
}

export default function App() {
  const [, refreshLanguage] = useState(0)
  useEffect(() => {
    const refresh = () => refreshLanguage(i => i + 1)
    window.addEventListener('nnmp-language', refresh)
    return () => window.removeEventListener('nnmp-language', refresh)
  }, [])
  const [collapsed, setCollapsed] = useState(false)
  const [planning, setPlanning] = useState(() => new URLSearchParams(window.location.search).get('trip') === '1')
  const [tumlum, setTumlum] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) !== 'classic'
    } catch {
      return true
    }
  })

  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tumlum ? '#eef1ff' : '#0f766e')
  }, [tumlum])

  const toggleTheme = () => {
    track('change_theme')
    setTumlum(!tumlum)
    try {
      localStorage.setItem(THEME_KEY, tumlum ? 'classic' : 'tumlum')
    } catch {
      // Vẫn đổi được giao diện trong phiên này nếu trình duyệt chặn lưu trữ.
    }
  }
  const themeLabel = tumlum ? 'Chuyển sang giao diện cũ' : 'Dùng giao diện TùmLum'
  const themeButton = (
    <button
      type="button"
      className="theme-switch"
      aria-label={tr(themeLabel)}
      title={tr(themeLabel)}
      onClick={toggleTheme}
    >
      <Palette size={19} strokeWidth={2.3} aria-hidden="true" />
    </button>
  )
  const [mode, setMode] = useState<AppMode>(parseInitialMode)
  const [data, setData] = useState<StationsData | null>(null)
  const [cafes, setCafes] = useState<Place[] | null>(null)
  const [energy, setEnergy] = useState<Partial<Record<'fuel' | 'swap' | 'camping', Place[]>>>({})
  const [food, setFood] = useState<Place[] | null>(null)
  const [showCafesOverlay, setShowCafesOverlay] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [stationFilter, setStationFilter] = useState<StationFilter>(() => ({
    ...DEFAULT_STATION_FILTER,
    network: defaultScope(readStoredVehicle())
  }))
  const [placeFilter, setPlaceFilter] = useState<PlaceFilter>(() =>
    (mode === 'cafes' || mode === 'food') && new URLSearchParams(location.search).get('pilot') === '1'
      ? { ...DEFAULT_PLACE_FILTER, tag: pilotTag } : DEFAULT_PLACE_FILTER)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [initialNearMe] = useState(readNearMeSession)
  const [nearMe, setNearMe] = useState(() => {
    // Link tới một trạm/quán: không khôi phục "Gần tôi", kẻo nơi được mở nằm ngoài bán kính và bị đóng ngay.
    const params = new URLSearchParams(location.search)
    return initialNearMe.on && placeFilter.tag !== pilotTag && !params.has('place') && !params.has('station')
  })
  const [nearMeRadiusKm, setNearMeRadiusKm] = useState<number>(initialNearMe.km)
  const [anchorPoint, setAnchorPoint] = useState<AnchorPoint | null>(null)
  const [routePreview, setRoutePreview] = useState<RoutePreview | null>(null)
  const [routeLoading, setRouteLoading] = useState(false)
  const [routeError, setRouteError] = useState<string | null>(null)
  const returnSnap = useRef<SheetSnap>('half')
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>('half')
  const [isOnline, setIsOnline] = useState(() => navigator.onLine)
  const initialUrlHandledRef = useRef(false)
  // Link tới trạm cộng đồng góp (cm-…): đợi danh sách đó tải xong rồi mới mở.
  const pendingCommunityIdRef = useRef<string | null>(null)
  const pendingPlaceIdRef = useRef<string | null>(
    new URLSearchParams(window.location.search).get('place')
  )
  const pendingRouteTargetRef = useRef<{
    id: string
    lat: number
    lng: number
    vehicle?: 'car' | 'bike'
  } | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const geo = useGeolocation()
  // Việc người dùng đang chờ vị trí, để bật quyền xong thì làm tiếp đúng việc đó.
  const locateFor = useRef<(() => void) | null>(null)
  const [locationHelp, setLocationHelp] = useState<LocationProblem | null>(null)
  const [recenter, setRecenter] = useState(0)
  const isMobile = useIsMobile()
  const pwa = usePwaInstall()
  const auth = useAuth()
  const { saved, toggleSaved, temporary, syncError } = useSavedStations(auth.user)
  const [appsOpen, setAppsOpen] = useState(false)
  const openChargingApps = showsAppDirectory(nativePlatform)
    ? () => { track('charging_apps_open'); setAppsOpen(true) }
    : undefined
  const headerActions = () => (
    <>
      {auth.enabled && (
        <AccountButton user={auth.user} busy={auth.busy} onSignIn={() => { auth.signIn() }} onOpenProfile={() => { track('community_open'); setProfileOpen(true) }} />
      )}
      {themeButton}
      {openChargingApps && <button
        type="button"
        className="apps-open-btn"
        aria-label={tr("Danh mục ứng dụng sạc")}
        title={tr("Danh mục ứng dụng sạc xe điện")}
        onClick={() => { openChargingApps() }}
      >
        <Smartphone size={16} strokeWidth={2.2} aria-hidden="true" />
      </button>}
    </>
  )
  const [profileOpen, setProfileOpen] = useState(false)
  const [meOpen, setMeOpen] = useState(false)
  const community = useCommunity(auth.user, mode === 'stations')
  // Mở hồ sơ: vẽ ngay bằng số đã có, đồng thời lấy lại điểm mới nhất (có thể đã được người khác xác nhận).
  const refreshCommunityProfile = community.refreshProfile
  useEffect(() => {
    if (profileOpen) void refreshCommunityProfile()
  }, [profileOpen, refreshCommunityProfile])
  const [addOpen, setAddOpen] = useState(false)
  // Trạm cần mở sẵn form báo số trụ (người dùng nhận ra trạm mình định báo đã có).
  const [reportFor, setReportFor] = useState<string | null>(null)
  function openAddStation(entry: 'list' | 'empty' | 'profile' | 'map') {
    track('station_submit_open', { entry_type: entry })
    setProfileOpen(false)
    setAddOpen(true)
  }
  const openStationId = selection?.id ?? null
  useEffect(() => {
    setReportFor((id) => (id === openStationId ? id : null))
  }, [openStationId])
  async function submitNewStation(submission: StationSubmission) {
    const { outcome } = await sendSubmission(submission)
    track('station_submit', { outcome })
    setAddOpen(false)
    community.notify(outcome === 'created'
      ? `Đã gửi, chờ duyệt. Được duyệt là +${newStationReward(submission.brand)} điểm!`
      : `Có người cũng báo trạm này. Được duyệt là bạn +${POINTS.newStationConfirm} điểm!`)
  }
  const { vehicle, setVehicle } = useVehicle()
  const [vehiclePickerOpen, setVehiclePickerOpen] = useState(false)
  const userDefaultFilter = useMemo<StationFilter>(
    () => ({ ...DEFAULT_STATION_FILTER, network: defaultScope(vehicle) }),
    [vehicle]
  )

  // Xe chọn khi chưa đăng nhập chỉ nằm trên máy. Chỉ lưu vào hồ sơ khi người dùng bấm Lưu.
  const vehicleSyncedFor = useRef<string | null>(null)
  useEffect(() => {
    if (!auth.user) {
      vehicleSyncedFor.current = null
      return
    }
    const profile = community.profile
    if (!profile || vehicleSyncedFor.current === auth.user.uid) return
    vehicleSyncedFor.current = auth.user.uid
    // Lần trước đổi xe mà mất mạng: gửi lại lựa chọn đó thay vì để hồ sơ cũ ghi đè.
    const unsent = readUnsentVehicle(auth.user.uid)
    if (unsent && unsent.vehicle === (vehicle?.id ?? null)) return pushVehicle(auth.user.uid, unsent)
    if (unsent) writeUnsentVehicle(auth.user.uid, null)
    if (!profile.vehicle || profile.vehicle === vehicle?.id) return
    setVehicle(profile.vehicle)
    if (!selection && !new URLSearchParams(window.location.search).has('station')) {
      const scope = defaultScope(vehicleById(profile.vehicle))
      setStationFilter(f => ({ ...f, network: scope, brand: 'all', vetcPartner: false }))
    }
  }, [auth.user, community.profile, vehicle, selection, setVehicle])

  function updateStationFilter(next: StationFilter) {
    if (next.brand !== stationFilter.brand && next.brand !== 'all') {
      if (!inScope(next.brand, next.network)) next = { ...next, network: 'all' }
      if (!isVetcPartner(next.brand)) next = { ...next, vetcPartner: false }
    } else if (next.vetcPartner && !stationFilter.vetcPartner) {
      next = { ...next, network: 'others', brand: 'all' }
    }
    if (next.brand !== stationFilter.brand) track('filter_brand', { charging_network: next.brand })
    if (next.vetcPartner !== stationFilter.vetcPartner) track(next.vetcPartner ? 'filter_vetc' : 'clear_vetc')
    for (const key of ['vehicle', 'charge', 'venueBrand', 'type', 'province', 'country', 'sort', 'onlySaved', 'onlyWithPower'] as const) {
      if (next[key] !== stationFilter[key]) track('filter_station', { filter_type: key,
        filter_value: key === 'province' || key === 'country' ? 'selected' : String(next[key]) })
    }
    setStationFilter(next)
  }

  function updatePlaceFilter(next: PlaceFilter) {
    for (const key of ['tag', 'nearStationOnly', 'hasHoursOnly', 'country', 'province'] as const) {
      if (next[key] !== placeFilter[key]) track('filter_place', { screen_name: mode, filter_type: key,
        filter_value: key === 'province' || key === 'country' ? 'selected' : String(next[key]) })
    }
    setPlaceFilter(next)
  }

  function changeRadius(km: number) {
    track('filter_radius', { radius_km: km })
    setNearMeRadiusKm(km)
  }

  function switchScope(network: StationFilter['network']) {
    track('filter_' + network)
    setStationFilter(f => ({ ...f, network, vetcPartner: false, brand: 'all' }))
  }

  function quickNetwork(value: string) {
    updateStationFilter({
      ...stationFilter, network: 'others', vetcPartner: value === 'vetc' && !stationFilter.vetcPartner,
      brand: value === 'vetc' || value === stationFilter.brand ? 'all' : value
    })
  }

  const [vehicleError, setVehicleError] = useState('')
  function saveVehicle(id: string | null, vehiclePublic: boolean) {
    setVehicleError('')
    setVehicle(id)
    setVehiclePickerOpen(false)
    track(id ? 'select_vehicle' : 'clear_vehicle')
    setStationFilter(f => ({ ...f, network: defaultScope(vehicleById(id)), vetcPartner: false, brand: 'all' }))
    if (auth.user) pushVehicle(auth.user.uid, { vehicle: id, vehiclePublic: id ? vehiclePublic : false })
  }
  function pushVehicle(uid: string, choice: UnsentVehicle) {
    writeUnsentVehicle(uid, choice)
    community.saveProfile(choice).then(
      () => { if (sameChoice(readUnsentVehicle(uid), choice)) writeUnsentVehicle(uid, null) },
      () => setVehicleError('Chưa đồng bộ được xe. Thay đổi chỉ áp dụng trên máy này.'))
  }
  const accountNotice = vehicleError || (auth.error ?? (syncError ? 'Chưa đồng bộ được trạm đã lưu, vẫn giữ trên máy này' : null))

  // GA4: màn hình theo chế độ, và nội dung được mở.
  useEffect(() => {
    track('screen_view', { screen_name: mode })
    track('view_' + mode)
  }, [mode])
  const selectedId = selection?.id ?? null
  useEffect(() => {
    if (selectedId) {
      track('select_content', { content_type: mode === 'stations' ? 'station' : mode, item_id: selectedId })
      track('detail_' + mode)
    }
  }, [selectedId])
  useEffect(() => {
    if (planning) track('trip_open')
  }, [planning])
  const activeQuery = (mode === 'stations' ? stationFilter.query : placeFilter.query).trim()
  useEffect(() => {
    if (activeQuery.length < 2) return
    const timer = setTimeout(() => track('search', { query_length: Math.min(activeQuery.length, 50), screen_name: mode }), 1500)
    return () => clearTimeout(timer)
  }, [activeQuery, mode])

  const loadStations = useCallback(() => {
    setLoadError(null)
    fetchStations()
      .then(setData)
      .catch((err: Error) => setLoadError(err.message))
  }, [])

  useEffect(() => {
    loadStations()
  }, [loadStations])

  useEffect(() => {
    if ((mode === 'fuel' || mode === 'swap' || mode === 'camping') && !energy[mode]) {
      fetchPlaces(mode).then(({ places }) => setEnergy(prev => ({ ...prev, [mode]: places })))
    }
  }, [mode, energy])

  // Tải lazy dữ liệu Cà phê / Ăn uống khi mở tab hoặc khi xem chi tiết trạm
  useEffect(() => {
    const needCafes = mode === 'cafes' || showCafesOverlay
    const needFood = planning || mode === 'food'
    if (needCafes && cafes === null) {
      fetchPlaces('cafes').then((res) => setCafes(res.places))
    }
    if (needFood && food === null) {
      fetchPlaces('food').then((res) => setFood(res.places))
    }
  }, [mode, showCafesOverlay, selection, cafes, food, planning])

  // Danh sách rỗng nghĩa là lần tải trước hỏng: có mạng lại thì tải lại.
  useEffect(() => {
    if (!isOnline) return
    setCafes((list) => (list?.length === 0 ? null : list))
    setFood((list) => (list?.length === 0 ? null : list))
    setEnergy((prev) => Object.values(prev).some((list) => list?.length === 0)
      ? Object.fromEntries(Object.entries(prev).filter(([, list]) => list?.length)) : prev)
  }, [isOnline])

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (planning || document.querySelector('dialog[open]')) return
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !isMobile)) {
        const tag = (e.target as HTMLElement | null)?.tagName
        if (e.key === '/' && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT')) return
        e.preventDefault()
        if (!isMobile) setSelection(null)
        setCollapsed(false)
        requestAnimationFrame(() => {
          searchInputRef.current?.focus()
          searchInputRef.current?.select()
        })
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
  }, [isMobile, planning])

  // Ghép số trụ & kW do cộng đồng báo vào trạm chưa có dữ liệu trụ chính thức.
  // Trạm cộng đồng góp tải sau và ghép thêm vào cuối; không có thì vẫn là đúng mảng cũ.
  const stations = useMemo(() => {
    if (!data) return null
    const facts = community.facts
    const official = Object.keys(facts).length
      ? data.stations.map((s) => (facts[s.id] && !s.pillars.length ? { ...s, community: facts[s.id] } : s))
      : data.stations
    return withCommunityStations(official, community.contributed ?? [], facts)
  }, [data, community.facts, community.contributed])
  const [campFacts, setCampFacts] = useState<CampFacts>({})
  const needCamp = mode === 'camping' || planning
  useEffect(() => {
    if (!needCamp) return
    let active = true
    communityRequest<{facts: CampFacts}>('/api/camping').then(r => {
      if (active) setCampFacts(r.facts)
    }).catch(() => {})
    return () => { active = false }
  }, [needCamp])
  useEffect(() => {
    if (planning && !energy.camping) fetchPlaces('camping').then(r => setEnergy(prev=>({...prev,camping:r.places})))
  }, [planning,energy.camping])
  const camps = useMemo(() => energy.camping?.map(p => {
    const facts = campFacts[p.id]
    if (!facts) return p
    const tags = [...(p.tags ?? []), 'Có góp ý']
    if (supported(facts,'sleeping') && !facts.votes.parking.no && !facts.votes.parking.ask) tags.push('Ngủ trong xe')
    if (!p.noTent && supported(facts,'tent')) tags.push('Lều qua đêm')
    if (supported(facts,'parking')) tags.push('Đỗ qua đêm')
    if (supported(facts,'road')) tags.push('Xe gầm thấp')
    return {...p, tags, campFacts:facts}
  }) ?? null, [energy.camping,campFacts])
  const rawPlaces = mode === 'camping' ? camps : mode === 'cafes' ? cafes : mode === 'food' ? food : mode === 'stations' ? null : energy[mode] ?? null
  const { list: businesses, setList: setBusinesses } = useListings(mode === 'cafes' || mode === 'food')
  const activePlaces = useMemo(() => {
    if (!rawPlaces || (mode !== 'cafes' && mode !== 'food')) return rawPlaces
    return rawPlaces.map(p => {
      const target = pilot.get(p.id)
      if (!target || target.name !== p.name || target.address !== p.address) return p
      const business = businesses.find(row => row.place === p.id)
      const tags = business?.hours ? (p.tags ?? []).filter(tag => tag !== '24/7') : p.tags
      if (business?.hours === '24/7') tags?.push('24/7')
      return { ...p, business, tags, openHours: business?.hours || p.openHours }
    })
  }, [mode, rawPlaces, businesses])

  // Đọc ?station=<id>, ?place=<id>, ?nearme=1 khi tải trang lần đầu
  useEffect(() => {
    if (!stations || initialUrlHandledRef.current) return
    initialUrlHandledRef.current = true
    const params = new URLSearchParams(window.location.search)
    const requested = params.get('station')
    const stationId = requested && (data?.aliases?.[requested] ?? requested)
    const linked = mode === 'stations' && stationId ? stations.find((s) => s.id === stationId) : undefined
    if (linked) {
      // Link chia sẻ trỏ tới trạm đang bị ẩn theo xe của tôi: mở rộng ra "Tất cả" để vẫn thấy.
      setStationFilter((f) => (inScope(linked.brand, f.network) ? f : { ...f, network: 'all' }))
      setSelection({ id: linked.id, origin: 'list' })
    } else if (mode === 'stations' && stationId && isCommunityStationId(stationId)) {
      pendingCommunityIdRef.current = stationId
    }
    if (params.get('nearme') === '1') {
      setNearMe(true)
      locateFor.current = locateNearMe
      geo.locate()
    } else if (nearMe && !geo.location) {
      // Trang nạp lại lúc máy đang hỏi quyền cũng vào đây, nên bị từ chối vẫn phải hướng dẫn.
      // Hỏng thì "Gần tôi" tự tắt, nên mỗi phiên chỉ hiện một lần.
      locateFor.current = locateNearMe
      geo.locate()
    }
  }, [stations, mode, geo, data, initialNearMe])

  useEffect(() => {
    const id = pendingCommunityIdRef.current
    if (!id || !stations || community.contributed === null) return
    pendingCommunityIdRef.current = null
    // Trong lúc đợi người dùng đã mở trạm khác hoặc chuyển tab thì thôi.
    if (selection || mode !== 'stations') return
    const target = stations.find((s) => s.id === id)
    if (!target) return community.notify(community.failed
      ? 'Chưa tải được trạm này. Kiểm tra kết nối rồi mở lại liên kết.'
      : 'Không mở được trạm này, có thể trạm đã được gỡ')
    setStationFilter((f) => (inScope(target.brand, f.network) ? f : { ...f, network: 'all' }))
    setSelection({ id, origin: 'list' })
  }, [stations, community.contributed, selection, mode])

  useEffect(() => {
    try {
      sessionStorage.setItem(NEAR_ME_KEY, JSON.stringify({ on: nearMe && !anchorPoint, km: nearMeRadiusKm }))
    } catch {
      // Không lưu được thì chỉ mất lựa chọn khi tải lại trang.
    }
  }, [nearMe, anchorPoint, nearMeRadiusKm])

  // Áp dụng ?place=<id> sau khi cafes/food tải xong
  useEffect(() => {
    const pendingId = pendingPlaceIdRef.current
    if (!pendingId || !activePlaces) return
    pendingPlaceIdRef.current = null
    if (activePlaces.some((p) => p.id === pendingId)) {
      setSelection({ id: pendingId, origin: 'list' })
    }
  }, [activePlaces])

  // Đồng bộ URL (?station=<id> hoặc ?mode=...&place=<id>)
  useEffect(() => {
    if (!initialUrlHandledRef.current) return
    const url = new URL(window.location.href)
    if (placeFilter.tag === pilotTag) url.searchParams.set('pilot','1')
    else url.searchParams.delete('pilot')
    if (!planning) url.searchParams.delete('trip')
    if (mode === 'stations') {
      url.searchParams.delete('mode')
      url.searchParams.delete('place')
      if (selection) url.searchParams.set('station', selection.id)
      else url.searchParams.delete('station')
    } else {
      url.searchParams.delete('station')
      url.searchParams.set('mode', mode)
      if (selection) url.searchParams.set('place', selection.id)
      else url.searchParams.delete('place')
    }
    const next = `${url.pathname}${url.search}${url.hash}`
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
    if (next !== current) window.history.replaceState(null, '', next)
  }, [mode, selection, planning, placeFilter.tag])

  const countries = useMemo(() => {
    const list =
      mode === 'stations'
        ? (stations ?? []).map((s) => s.country || 'VN')
        : (activePlaces ?? []).map((p) => p.country || 'VN')
    return [...new Set(list)].sort()
  }, [mode, stations, activePlaces])

  const venueBrands = useMemo(() => [...new Set((stations ?? []).flatMap(s => s.venueBrand ? [s.venueBrand] : []))]
    .sort((a, b) => a.localeCompare(b, 'vi')), [stations])

  const brands = useMemo(() => {
    const counts = new Map<string, number>()
    for (const s of stations ?? []) {
      counts.set(s.brand, (counts.get(s.brand) ?? 0) + 1)
    }
    return [...counts.keys()].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
  }, [stations])

  // Chỉ mục tìm kiếm chỉ dựng khi có chữ trong ô tìm: dựng cho ~24.000 trạm tốn vài trăm ms
  // trên điện thoại, không đáng để chặn lần hiện danh sách đầu tiên.
  const stationQuery = useSettledQuery(stationFilter.query)
  const placeQuery = useSettledQuery(placeFilter.query)
  const stationSearchActive = stationQuery.trim() !== ''
  const stationSearchIndex = useMemo(() => {
    const map = new Map<string, string>()
    if (!stationSearchActive) return map
    for (const s of stations ?? []) {
      const power = stationMaxPower(s)
      const rating = power ? [s.current, power + ' kW', power + 'kW', s.acPowerKw && 'AC ' + s.acPowerKw + ' kW'].filter(Boolean).join(' ') : ''
      const hardware = s.pillars.map((p) => `${p.vendor ?? ''} ${p.model ?? ''}`).join(' ')
      map.set(
        s.id,
        normalizeText(
          `${s.name} ${s.address} ${s.mapAddress} ${s.province ?? ''} ${s.brand} ${s.owner} ${s.venueBrand ?? ''} ${s.venueBrand === 'Omoda & Jaecoo' ? 'omada' : ''} ${isVetcPartner(s.brand) ? 'vetc' : ''} ${s.code ?? ''} ${hardware} ${rating}`
        )
      )
    }
    return map
  }, [stations, stationSearchActive])

  const placeSearchIndex = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of activePlaces ?? []) {
      map.set(
        p.id,
        normalizeText(
          `${p.name} ${p.brand ?? ''} ${p.kind === 'swap' && p.brand === 'VinFast' ? 'V-Green VGreen' : ''} ${p.address} ${p.district ?? ''} ${p.province ?? ''} ${(p.tags ?? []).flatMap(tag => [tag, englishLabel(tag)]).join(' ')}`
        )
      )
    }
    return map
  }, [activePlaces])

  const brandCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const s of stations ?? []) {
      if (stationFilter.country !== 'all' && s.country !== stationFilter.country) continue
      counts[s.brand] = (counts[s.brand] ?? 0) + 1
    }
    return counts
  }, [stations, stationFilter.country])

  const stationProvinces = useMemo(
    () =>
      [
        ...new Set(
          (stations ?? [])
            .filter((s) => stationFilter.country === 'all' || s.country === stationFilter.country)
            .map((s) => s.province)
            .filter((p): p is string => Boolean(p))
        )
      ].sort((a, b) => a.localeCompare(b, 'vi')),
    [stations, stationFilter.country]
  )

  const placeProvinces = useMemo(
    () =>
      [
        ...new Set(
          (activePlaces ?? [])
            .filter((p) => placeFilter.country === 'all' || p.country === placeFilter.country)
            .map((p) => p.province)
            .filter((p): p is string => Boolean(p))
        )
      ].sort((a, b) => a.localeCompare(b, 'vi')),
    [activePlaces, placeFilter.country]
  )

  const placeTags = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of activePlaces ?? []) {
      for (const t of p.tags ?? []) {
        counts.set(t, (counts.get(t) ?? 0) + 1)
      }
    }
    const tags = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t)
    if (activePlaces?.some(p => pilot.has(p.id))) tags.unshift(pilotTag)
    return tags
  }, [activePlaces])

  // Mọi lựa chọn trừ chữ đang gõ: gõ thêm một chữ chưa phải lọc lại.
  const stationFilterKey = JSON.stringify({ ...stationFilter, query: '' })
  const stationCandidates = useMemo(() => {
    if (!stations) return []
    const query = normalizeText(stationQuery.trim())
    return stations.filter((s) => {
      if (stationFilter.country !== 'all' && s.country !== stationFilter.country) return false
      if (stationFilter.onlySaved && !saved.has(s.id)) return false
      if (stationFilter.venueBrand !== 'all' && stationFilter.venueBrand !== s.venueBrand) return false
      if (stationFilter.province !== 'all' && s.province !== stationFilter.province) return false
      if (stationFilter.type !== 'all' && s.type !== stationFilter.type) return false
      if (
        stationFilter.vehicle === 'unknown'
          ? !!s.vehicle
          : stationFilter.vehicle !== 'all' && s.vehicle !== 'all' && s.vehicle !== stationFilter.vehicle
      )
        return false
      if (!matchesCharge(s, stationFilter.charge)) return false
      if (stationFilter.onlyWithPower && !stationMaxPower(s)) return false
      if (query && !(stationSearchIndex.get(s.id) ?? '').includes(query)) return false
      return true
    })
  }, [stations, stationFilterKey, stationQuery, stationSearchIndex, saved])

  const referenceOrigin = anchorPoint ?? geo.location
  const nearMeEffective = nearMe || !!anchorPoint

  // Số trên mỗi nút là kết quả sau khi chuyển nhóm, giữ truy vấn và bán kính.
  const scopeCounts = useMemo(() => {
    let vinfast = 0, others = 0, vetc = 0
    for (const s of stationCandidates) {
      if (nearMeEffective && referenceOrigin && haversineKm(referenceOrigin, s) > nearMeRadiusKm) continue
      if (isVinFastNetwork(s.brand)) vinfast++
      else others++
      if (isVetcPartner(s.brand)) vetc++
    }
    return { vinfast, others, vetc }
  }, [stationCandidates, nearMeEffective, referenceOrigin, nearMeRadiusKm])

  const baseStations = useMemo(() => stationCandidates.filter(s =>
    inScope(s.brand, stationFilter.network) &&
    (!stationFilter.vetcPartner || isVetcPartner(s.brand)) &&
    (stationFilter.brand === 'all' || stationFilter.brand === s.brand)
  ), [stationCandidates, stationFilter.network, stationFilter.vetcPartner, stationFilter.brand])

  const filteredStations = useMemo(() => {
    const from = referenceOrigin
    const list =
      nearMeEffective && from
        ? baseStations.filter((s) => haversineKm(from, s) <= nearMeRadiusKm)
        : [...baseStations]

    if (stationFilter.sort === 'power') {
      return list.sort((a, b) => {
        const diff = (stationMaxPower(b) ?? 0) - (stationMaxPower(a) ?? 0)
        if (diff !== 0) return diff
        return from ? haversineKm(from, a) - haversineKm(from, b) : 0
      })
    }

    if (from) {
      return list.sort((a, b) => haversineKm(from, a) - haversineKm(from, b))
    }

    // Khi chưa có vị trí, ưu tiên trạm công cộng có thông số rõ ràng.
    const rank = (s: Station) =>
      Number(s.status === 'Đang hoạt động') * 4 +
      Number(s.type === 'Công cộng') * 2 +
      Number(!!stationMaxPower(s))
    return list.sort((a, b) => rank(b) - rank(a))
  }, [baseStations, nearMeEffective, nearMeRadiusKm, referenceOrigin, stationFilter.sort])

  const placeFilterKey = JSON.stringify({ ...placeFilter, query: '' })
  const basePlaces = useMemo(() => {
    if (!activePlaces) return []
    const query = normalizeText(placeQuery.trim())
    return activePlaces.filter((p) => {
      if (placeFilter.country !== 'all' && p.country !== placeFilter.country) return false
      if (placeFilter.province !== 'all' && p.province !== placeFilter.province) return false
      if (placeFilter.tag === pilotTag && !pilot.has(p.id)) return false
      if (placeFilter.tag !== pilotTag && placeFilter.tag !== 'all' && !placeFilter.tag.split('|').every(t => p.tags?.includes(t))) return false
      if (placeFilter.nearStationOnly && !p.nearStationId) return false
      if (placeFilter.hasHoursOnly && !p.openHours) return false
      if (query && !(placeSearchIndex.get(p.id) ?? '').includes(query)) return false
      return true
    })
  }, [activePlaces, placeFilterKey, placeQuery, placeSearchIndex])

  const filteredPlaces = useMemo(() => {
    const from = referenceOrigin
    if (!from) return basePlaces
    const list = nearMeEffective
      ? basePlaces.filter((p) => haversineKm(from, p) <= nearMeRadiusKm)
      : [...basePlaces]
    return list.sort((a, b) => haversineKm(from, a) - haversineKm(from, b))
  }, [basePlaces, nearMeEffective, nearMeRadiusKm, referenceOrigin])

  const mapPlaces = useMemo(() => {
    if (mode === 'stations') return cafes ?? []
    return filteredPlaces
  }, [mode, cafes, filteredPlaces])

  // Mở tab quán lần đầu: file vài MB còn đang tải/parse. Giữ nguyên lớp đang hiện trên bản đồ
  // (cùng chế độ, quán và tỉnh của nó) tới khi dữ liệu sẵn sàng, thay vì để bản đồ trống.
  const placesPending = mode !== 'stations' && activePlaces === null
  const mapProvince = mode === 'stations' ? stationFilter.province : placeFilter.province
  const liveMapView = useMemo(
    () => ({ mode, places: mapPlaces, provinceFilter: mapProvince }),
    [mode, mapPlaces, mapProvince]
  )
  const shownMapViewRef = useRef(liveMapView)
  if (!placesPending) shownMapViewRef.current = liveMapView
  const mapView = shownMapViewRef.current
  const mapLoadingPill = placesPending ? (
    <div className="map-loading-pill" role="status">{tr("Đang tải dữ liệu…")}</div>
  ) : null

  // Bỏ chọn nếu item đang chọn bị bộ lọc ẩn đi
  useEffect(() => {
    if (!selection) return
    if (mode === 'stations') {
      if (!stations) return
      if (!filteredStations.some((s) => s.id === selection.id)) setSelection(null)
    } else {
      if (!activePlaces) return
      if (!filteredPlaces.some((p) => p.id === selection.id)) setSelection(null)
    }
  }, [mode, stations, activePlaces, filteredStations, filteredPlaces, selection])

  const selectedStationIndex = useMemo(
    () =>
      mode === 'stations' && selection ? filteredStations.findIndex((s) => s.id === selection.id) : -1,
    [mode, selection, filteredStations]
  )
  const selectedStation = selectedStationIndex >= 0 ? filteredStations[selectedStationIndex] : null
  const visitsSlot = selectedStation ? (
    <ChargeVisits key={selectedStation.id + ':' + (auth.user?.uid ?? '')}
      station={selectedStation} preferred={vehicle?.id} signedIn={!!auth.user}
      enabled={auth.enabled} onSignIn={auth.signIn} />
  ) : null

  const selectedPlaceIndex = useMemo(
    () =>
      mode !== 'stations' && selection ? filteredPlaces.findIndex((p) => p.id === selection.id) : -1,
    [mode, selection, filteredPlaces]
  )
  const selectedPlace = selectedPlaceIndex >= 0 ? filteredPlaces[selectedPlaceIndex] : null

  const ownerSlot = selectedPlace && pilot.get(selectedPlace.id)?.name === selectedPlace.name &&
    pilot.get(selectedPlace.id)?.address === selectedPlace.address ? <BusinessPanel
      key={selectedPlace.id + ':' + (auth.user?.uid ?? '')} place={selectedPlace} signedIn={!!auth.user}
      signIn={auth.enabled ? auth.signIn : undefined}
      update={row => setBusinesses(prev => [...prev.filter(v => v.place !== row.place),row])} /> : null
  const placeSlot = selectedPlace?.kind === 'camping' ? <CampPanel
    key={selectedPlace.id + ':' + (auth.user?.uid ?? '')} place={selectedPlace} signedIn={!!auth.user}
    signIn={auth.enabled ? auth.signIn : undefined}
    update={summary => setCampFacts(prev => {
      const next = {...prev}
      if (summary) next[selectedPlace.id] = summary
      else delete next[selectedPlace.id]
      return next
    })} /> : null

  const nearestFallback = useMemo(() => {
    const activeBase = mode === 'stations' ? baseStations : basePlaces
    const activeCount = mode === 'stations' ? filteredStations.length : filteredPlaces.length
    if (!nearMeEffective || !referenceOrigin || activeCount > 0 || activeBase.length === 0) return null
    const from = referenceOrigin
    let closestKm = Infinity
    for (const item of activeBase) {
      const km = haversineKm(from, item)
      if (km < closestKm) closestKm = km
    }
    const nextRadius = RADIUS_OPTIONS.find((r) => r > nearMeRadiusKm) ?? null
    return { closestKm, nextRadius }
  }, [
    mode,
    nearMeEffective,
    referenceOrigin,
    baseStations,
    basePlaces,
    filteredStations.length,
    filteredPlaces.length,
    nearMeRadiusKm
  ])

  // Chỉ nhận tuyến của lần hỏi mới nhất: đổi trạm giữa chừng thì hủy lần cũ.
  const routeRequest = useRef<AbortController | null>(null)
  const cancelRoute = useCallback(() => {
    routeRequest.current?.abort()
    routeRequest.current = null
  }, [])
  const loadRoute = useCallback(
    async (
      origin: { lat: number; lng: number },
      target: { id: string; lat: number; lng: number; vehicle?: 'car' | 'bike' }
    ) => {
      cancelRoute()
      const ctrl = new AbortController()
      routeRequest.current = ctrl
      const timer = window.setTimeout(() => ctrl.abort(), 20000)
      const current = () => routeRequest.current === ctrl
      setRouteLoading(true)
      setRouteError(null)
      try {
        const res = await fetchBestRoute(target.id, origin, target, { vehicle: target.vehicle, signal: ctrl.signal })
        if (!current()) return
        if (ctrl.signal.aborted) throw new Error('timeout')
        if (!res) {
          setRoutePreview(null)
          track('route_error')
          setRouteError('Không tìm được tuyến đường — hãy dùng nút Chỉ đường bên cạnh.')
        } else {
          track('route_ready')
          setRoutePreview(res)
        }
      } catch {
        if (!current()) return
        setRoutePreview(null)
        track('route_error')
        setRouteError('Lỗi tải tuyến đường — thử lại hoặc mở Google Maps.')
      } finally {
        clearTimeout(timer)
        if (current()) setRouteLoading(false)
      }
    },
    [cancelRoute]
  )

  // Xóa tuyến cũ khi đổi item đang chọn
  useEffect(() => {
    cancelRoute()
    setRoutePreview(null)
    setRouteError(null)
    setRouteLoading(false)
    pendingRouteTargetRef.current = null
  }, [selection?.id, mode, cancelRoute])

  useEffect(() => {
    if (isMobile && routePreview) setSheetSnap('peek')
  }, [routePreview, isMobile])

  // Hoàn tất vẽ tuyến nếu vừa xin GPS xong
  useEffect(() => {
    const pending = pendingRouteTargetRef.current
    if (!pending || geo.locating) return
    if (geo.location) {
      pendingRouteTargetRef.current = null
      loadRoute(geo.location, pending)
    } else if (geo.error) {
      pendingRouteTargetRef.current = null
      setRouteLoading(false)
      setRouteError(geo.error)
    }
  }, [geo.location, geo.error, geo.locating, loadRoute])

  // Không lấy được vị trí: hiện hướng dẫn thay vì để nút "Gần tôi" bấm mãi không có gì.
  useEffect(() => {
    if (!geo.failure) return
    if (!anchorPoint && !geo.location) setNearMe(false)
    if (locateFor.current) setLocationHelp(geo.failure.problem)
  }, [geo.failure])
  useEffect(() => {
    if (!geo.location) return
    locateFor.current = null
    setLocationHelp(null)
  }, [geo.location])
  // Chỉ theo dõi sau khi đã có vị trí lần đầu, để máy không hỏi quyền hai lần.
  const hasLocation = geo.location !== null
  useEffect(() => {
    if (recenter > 0 && hasLocation) void geo.watch()
  }, [recenter, hasLocation])

  function locateNearMe() {
    setNearMe(true)
    locateFor.current = locateNearMe
    geo.locate()
  }

  // Nút định vị trên bản đồ của app: đưa bản đồ về chỗ mình đứng rồi chạy theo.
  function locateOnMap() {
    track('map_locate')
    setRecenter((n) => n + 1)
    if (geo.location) return
    locateFor.current = locateOnMap
    geo.locate()
  }

  const locationHelpDialog = locationHelp && (
    <LocationHelp
      problem={locationHelp}
      locating={geo.locating}
      onRetry={() => locateFor.current?.()}
      onSearch={() => {
        const input = isMobile ? document.querySelector<HTMLInputElement>('.m-search input') : searchInputRef.current
        input?.focus()
      }}
      onClose={() => {
        locateFor.current = null
        setLocationHelp(null)
      }}
    />
  )

  const handlePreviewRoute = (target: {
    id: string
    lat: number
    lng: number
    vehicle?: 'car' | 'bike'
  }) => {
    track('route_preview', { item_id: target.id })
    // Vị trí của máy đã cũ thì hỏi lại, kẻo vẽ đường từ chỗ mình đứng lúc nãy.
    if (anchorPoint || (geo.location && !geo.isStale())) {
      loadRoute(referenceOrigin!, target)
    } else {
      pendingRouteTargetRef.current = target
      setRouteError(null)
      setRouteLoading(true)
      if (!geo.location) locateFor.current = () => handlePreviewRoute(target)
      geo.locate()
    }
  }

  const handleClearRoute = () => {
    cancelRoute()
    pendingRouteTargetRef.current = null
    setRoutePreview(null)
    setRouteError(null)
    setRouteLoading(false)
  }

  const handlePickAnchor = (anchor: AnchorPoint) => {
    track('search_area')
    setAnchorPoint(anchor)
    setSelection(null)
    setNearMe(true)
    setStationFilter((f) => ({ ...f, query: '', province: 'all' }))
    setPlaceFilter((f) => ({ ...f, query: '', province: 'all' }))
    if (isMobile) setSheetSnap('half')
  }

  const handleClearAnchor = () => {
    setAnchorPoint(null)
    if (!geo.location) setNearMe(false)
  }

  // Điểm đi, điểm đến và xe đã điền trong Lịch trình, giữ lại khi chuyển qua tab khác rồi quay về.
  const tripDraft = useRef<TripDraft | null>(null)

  // Tab "Đã lưu" là danh sách trạm chỉ lọc theo trái tim. Rời tab thì trả lại bộ lọc đang dùng trước đó.
  const beforeSaved = useRef<{ filter: StationFilter; nearMe: boolean; anchor: AnchorPoint | null; mode: AppMode } | null>(null)
  const savedOpen = mode === 'stations' && stationFilter.onlySaved

  function openSaved() {
    if (savedOpen) return setSelection(null)
    beforeSaved.current = { filter: stationFilter, nearMe, anchor: anchorPoint, mode }
    setMode('stations')
    setSelection(null)
    setNearMe(false)
    setAnchorPoint(null)
    setStationFilter({ ...DEFAULT_STATION_FILTER, network: 'all', onlySaved: true })
    setSheetSnap('full')
  }

  function leaveSaved(nextMode?: AppMode) {
    const before = beforeSaved.current
    beforeSaved.current = null
    setSelection(null)
    // Bật "Trạm đã lưu" từ hộp bộ lọc thì không có bản cũ: giữ nguyên các lọc khác.
    setStationFilter({ ...(before?.filter ?? stationFilter), onlySaved: false })
    if (before) {
      setNearMe(before.nearMe)
      setAnchorPoint(before.anchor)
    }
    setMode(nextMode ?? before?.mode ?? 'stations')
    setSheetSnap('half')
  }

  const navTab: NavTab = planning ? 'trip' : meOpen ? 'me' : savedOpen ? 'saved' : 'map'
  function handleNav(tab: NavTab) {
    track('nav_tab', { tab_name: tab })
    setPlanning(tab === 'trip')
    setMeOpen(tab === 'me')
    if (tab === 'saved') openSaved()
    if (tab !== 'map') return
    if (savedOpen) leaveSaved()
    else if (navTab === 'map') {
      // Bấm lại tab đang mở: về danh sách.
      setSelection(null)
      setSheetSnap('half')
    }
  }

  const handleModeChange = (nextMode: AppMode) => {
    if (savedOpen) return leaveSaved(nextMode)
    if (nextMode === mode) return
    setPlaceFilter(DEFAULT_PLACE_FILTER)
    setMode(nextMode)
    setSelection(null)
    if (isMobile) setSheetSnap('half')
  }

  const handleOpenPlace = (targetMode: Exclude<AppMode, 'stations'>, placeId: string) => {
    setNearMe(false)
    setAnchorPoint(null)
    pendingPlaceIdRef.current = placeId
    setMode(targetMode)
    setPlaceFilter(DEFAULT_PLACE_FILTER)
    setSelection({ id: placeId, origin: 'list' })
    if (isMobile) setSheetSnap('half')
  }

  const handleOpenStation = (stationId: string) => {
    setMeOpen(false)
    // Như handleOpenPlace: trạm được mở có thể nằm ngoài bán kính đang lọc.
    setNearMe(false)
    setAnchorPoint(null)
    setMode('stations')
    const target = stations?.find((s) => s.id === stationId)
    setStationFilter(target && !inScope(target.brand, userDefaultFilter.network)
      ? { ...userDefaultFilter, network: 'all' }
      : userDefaultFilter)
    setSelection({ id: stationId, origin: 'list' })
    if (isMobile) setSheetSnap('half')
  }

  const handleNearMe = () => {
    track(nearMe && geo.location ? 'near_me_off' : 'near_me', { radius_km: nearMeRadiusKm })
    setAnchorPoint(null)
    if (nearMe && geo.location) {
      setNearMe(false)
      return
    }
    if (!geo.location) return locateNearMe()
    // Hiện ngay theo chỗ đã biết, đồng thời hỏi lại: có thể đã đi xa từ lần trước.
    setNearMe(true)
    geo.locate()
  }

  const handleNearMeOff = () => {
    track('near_me_off', { radius_km: nearMeRadiusKm })
    setAnchorPoint(null)
    setNearMe(false)
  }

  const handleReset = () => {
    track('reset_filters', { screen_name: mode })
    if (mode === 'stations') setStationFilter(userDefaultFilter)
    else setPlaceFilter(DEFAULT_PLACE_FILTER)
    setAnchorPoint(null)
    setRoutePreview(null)
    setRouteError(null)
    setNearMe(false)
    setNearMeRadiusKm(RADIUS_OPTIONS[0])
  }

  // Nút định vị có sẵn của bản đồ (bản web).
  const handleMapLocateError = (code: number) => {
    // Chỉ báo khi bị chặn quyền; mất sóng GPS thoáng qua thì nút tự thử lại.
    if (code !== 1) return
    locateFor.current = locateOnMap
    geo.fail(browserProblem(code))
  }

  const handleUserLocation = (location: UserLocation) => {
    geo.setLocation(location)
  }

  const handleSelect = (sel: Selection) => {
    setSelection(sel)
    if (isMobile) {
      returnSnap.current = sheetSnap === 'peek' ? 'half' : sheetSnap
      setSheetSnap(sel.origin === 'list' ? 'full' : 'half')
    }
  }

  const backToList = () => {
    setSelection(null)
    setSheetSnap(returnSnap.current)
  }

  const handleClearSelection = useCallback(() => {
    setSelection(null)
    if (isMobile) setSheetSnap('peek')
  }, [isMobile])

  // ---------- App iOS/Android (trên web các hook này không làm gì) ----------
  // Nút Back của Android đóng lớp mở sau cùng trước; hết lớp thì app mới lui về nền.
  useBackHandler(isMobile && savedOpen && !planning, () => leaveSaved())
  useBackHandler(isMobile && sheetSnap === 'full' && !selection && !planning, () => setSheetSnap('half'))
  useBackHandler(selection !== null && !planning, () => {
    if (isMobile && selection?.origin === 'list') backToList()
    else handleClearSelection()
  })
  useBackHandler(planning, () => setPlanning(false))
  useBackHandler(meOpen, () => setMeOpen(false))
  useBackHandler(profileOpen, () => setProfileOpen(false))
  useBackHandler(vehiclePickerOpen, () => setVehiclePickerOpen(false))
  useBackHandler(addOpen, () => setAddOpen(false))
  useBackHandler(appsOpen, () => setAppsOpen(false))

  const handleFilterBrandFromApps = (brand: string) => {
    setMeOpen(false)
    setMode('stations')
    setSelection(null)
    setStationFilter((f) => ({
      ...f,
      network: inScope(brand, f.network) ? f.network : 'all',
      brand,
      vetcPartner: false
    }))
    if (isMobile) setSheetSnap('half')
  }

  // Link mở app (https://namngaymephai.com/app/?station=..&place=..&mode=..): áp dụng như khi web đọc URL.
  const [appLink, setAppLink] = useState<AppLink | null>(null)
  useAppLinks(setAppLink)
  useEffect(() => {
    if (!appLink || !stations) return
    setAppLink(null)
    setProfileOpen(false)
    setMeOpen(false)
    setVehiclePickerOpen(false)
    setAddOpen(false)
    setAppsOpen(false)
    document.querySelector<HTMLDialogElement>('dialog[open]')?.close()
    // Link không mang gì (chỉ mở app): giữ nguyên màn hình đang xem.
    if (!appLink.trip && !appLink.station && !appLink.place && !appLink.nearMe && appLink.mode === mode) return
    setPlanning(appLink.trip)
    // Link trỏ tới một trạm/quán: bỏ lọc gần tôi để nó không bị ẩn. Link chỉ đổi tab thì giữ
    // nguyên lựa chọn gần tôi và bán kính.
    if (appLink.station || appLink.place) {
      setAnchorPoint(null)
      setNearMe(appLink.nearMe)
    } else if (appLink.nearMe) {
      setAnchorPoint(null)
      setNearMe(true)
    }
    if (appLink.nearMe && !geo.location) locateNearMe()
    setMode(appLink.mode)
    if (isMobile) setSheetSnap('half')
    if (appLink.mode === 'stations') {
      const id = appLink.station && (data?.aliases?.[appLink.station] ?? appLink.station)
      const target = id ? stations.find((s) => s.id === id) : undefined
      if (target) {
        setStationFilter(inScope(target.brand, userDefaultFilter.network)
          ? userDefaultFilter
          : { ...userDefaultFilter, network: 'all' })
        setSelection({ id: target.id, origin: 'list' })
      } else {
        setSelection(null)
        if (id && isCommunityStationId(id) && community.contributed === null) pendingCommunityIdRef.current = id
      }
    } else if (appLink.place) {
      pendingPlaceIdRef.current = appLink.place
      setPlaceFilter(DEFAULT_PLACE_FILTER)
      setSelection({ id: appLink.place, origin: 'list' })
    } else {
      setSelection(null)
    }
  }, [appLink, stations])

  const communitySlot = selectedStation ? (
    <CommunityReport
      station={selectedStation}
      signedIn={Boolean(auth.user)}
      loginEnabled={auth.enabled}
      startOpen={reportFor === selectedStation.id}
      onSignIn={auth.signIn}
      onReport={async (pillars, maxKw, current) => {
        await community.report(selectedStation.id, pillars, maxKw, current)
        setReportFor(null)
      }}
    />
  ) : null
  const addStation = addOpen && (
    <Suspense fallback={null}>
      <AddStation
        signedIn={Boolean(auth.user)}
        signInBusy={auth.busy}
        signInError={auth.error}
        onSignIn={auth.signIn}
        stations={stations}
        location={geo.location}
        locating={geo.locating}
        locationError={geo.error}
        onLocate={() => { if (!geo.locating) locateFor.current = null; geo.locate() }}
        onSubmit={submitNewStation}
        onOpenExisting={(id) => {
          track('station_submit_existing')
          setAddOpen(false)
          setNearMe(false)
          setAnchorPoint(null)
          setReportFor(id)
          handleOpenStation(id)
          if (isMobile) setSheetSnap('full')
        }}
        onClose={() => setAddOpen(false)}
      />
    </Suspense>
  )

  const versionButton = (
    <button type="button" className="release-link" aria-haspopup="dialog" title={tr("Có gì mới?")} onClick={showRelease}>
      {isMobile && <span className="sheet-brand">{tr("Nằm Ngay Mé Phải")} · </span>}{release}
    </button>
  )
  const withPowerCount = useMemo(
    () => filteredStations.filter(stationMaxPower).length,
    [filteredStations]
  )

  const activeCount = mode === 'stations' ? filteredStations.length : filteredPlaces.length
  const unitLabel = tr(mode === 'stations' ? 'trạm' : placeUnits[mode])
  const resultCount = tr(`${activeCount.toLocaleString(locale)} ${unitLabel}`)
  const isLoadingList = mode === 'stations' ? stations === null : activePlaces === null

  const countLabel = isLoadingList
    ? tr('Đang tải dữ liệu…')
    : nearMeEffective && referenceOrigin
      ? anchorPoint
        ? `${resultCount} ${tr('quanh')} ${anchorPoint.label} (${nearMeRadiusKm} km)`
        : `${resultCount} ${tr('trong bán kính')} ${nearMeRadiusKm} km`
      : resultCount

  const emptyStateProps = mode !== 'stations' && activePlaces?.length === 0
    ? {
        emptyMessage: tr('Chưa tải được dữ liệu ') + tr(placeUnits[mode]) + tr('. Kiểm tra kết nối rồi thử lại.'),
        emptyActionLabel: 'Tải lại',
        onEmptyAction: () => {
          if (mode === 'cafes') setCafes(null)
          else if (mode === 'food') setFood(null)
          else setEnergy(prev => ({ ...prev, [mode]: undefined }))
        }
      }
    : nearestFallback
    ? {
        emptyMessage: `${tr('Không có')} ${unitLabel} ${tr('nào trong bán kính')} ${nearMeRadiusKm} ${tr('km (gần nhất cách')} ${formatKm(nearestFallback.closestKm)}).`,
        emptyActionLabel: nearestFallback.nextRadius
          ? `Mở rộng ${nearestFallback.nextRadius} km`
          : `${tr('Xem tất cả')} ${unitLabel}`,
        onEmptyAction: () => {
          if (nearestFallback.nextRadius) setNearMeRadiusKm(nearestFallback.nextRadius)
          else setNearMe(false)
        }
      }
    : mode === 'stations'
      ? {
          emptyMessage:
            stationFilter.onlySaved && !saved.size
              ? 'Chạm vào trái tim trên thẻ trạm để lưu vào thiết bị này.'
              : 'Không có trạm khớp với bộ lọc. Một số trạm thiếu thông tin.',
          ...(stationFilter.onlySaved && !saved.size && isMobile
            ? { emptyActionLabel: 'Về bản đồ', onEmptyAction: () => leaveSaved() }
            : { emptyActionLabel: 'Xóa bộ lọc', onEmptyAction: handleReset })
        }
      : {}

  if (loadError) {
    return (
      <div className="app-error">
        <h1>{tr("Bản đồ trạm sạc & Cà phê")}</h1>
        <p>{tr(loadError)}</p>
        <button type="button" className="btn btn--near-me btn--retry" onClick={loadStations}>
          <RotateCcw size={15} strokeWidth={2.2} aria-hidden="true" />
          {tr("Thử lại")}
        </button>
      </div>
    )
  }

  const bottomNav = isMobile && <BottomNav active={navTab} photoUrl={auth.user?.photoUrl} onChange={handleNav} />

  // Khung ngoài có cả ở máy tính để xoay ngang máy tính bảng không làm mất lịch trình đang xem.
  if (planning) return (
    <div className="m-shell" data-theme={tumlum ? 'tumlum' : 'classic'}>
    <TripPlanner camps={camps} tumlum={tumlum} stations={stations} food={food} location={geo.location}
      preferredModel={vehicle?.tripModel}
      miniEV={vehicle?.id === 'wuling-mini'}
      initialNetwork={stationFilter.brand !== 'all' ? stationFilter.brand : stationFilter.vetcPartner ? 'vetc'
        : stationFilter.network === 'vinfast' ? 'VinFast' : stationFilter.network}
      draft={tripDraft} onClose={() => setPlanning(false)} />
    {bottomNav}
    </div>
  )

  // ---------- Mobile: map fullscreen + topbar nổi + bottom sheet ----------
  if (isMobile) {
    const activeTitle = selectedStation?.name ?? selectedPlace?.name
    return (
      <div className="m-shell" data-theme={tumlum ? 'tumlum' : 'classic'}>
      <div className="m-app" data-theme={tumlum ? 'tumlum' : 'classic'}>
        <div className="m-map">
          <MapView
            tumlum={tumlum}
            variant="mobile"
            mode={mapView.mode}
            stations={filteredStations}
            places={mapView.places}
            showCafesOverlay={showCafesOverlay}
            onToggleCafesOverlay={() => { track('map_cafes', { enabled: !showCafesOverlay }); setShowCafesOverlay(v => !v) }}
            provinceFilter={mapView.provinceFilter}
            routeCoords={routePreview?.coordinates ?? null}
            anchorPoint={anchorPoint}
            selection={selection}
            userLocation={geo.location}
            nearMe={nearMe && !anchorPoint}
            onSelect={handleSelect}
            onClearSelection={handleClearSelection}
            onUserLocation={handleUserLocation}
            onLocateError={handleMapLocateError}
            onLocate={isNative ? locateOnMap : undefined}
            locating={geo.locating}
            recenter={recenter}
            onAddStation={auth.enabled ? () => openAddStation('map') : undefined}
          />
          {mapLoadingPill}
        </div>
        {temporary && (
          <div className="offline-pill" role="status">
            {tr("Chỉ lưu được trong phiên này")}
          </div>
        )}
        {accountNotice && (
          <div role="status"><button type="button" className="offline-pill" onClick={() => { setVehicleError(''); auth.clearError() }}>
            {tr(accountNotice)}
          </button></div>
        )}
        <MobileTopBar
          mode={mode}
          onModeChange={handleModeChange}
          stationFilter={stationFilter}
          placeFilter={placeFilter}
          countries={countries}
          brands={brands} venueBrands={venueBrands}
          provinces={mode === 'stations' ? stationProvinces : placeProvinces}
          placeTags={placeTags}
          localMatchCount={activeCount}
          searchFocus={referenceOrigin}
          anchorPoint={anchorPoint}
          onStationFilterChange={updateStationFilter}
          onPlaceFilterChange={updatePlaceFilter}
          onPickAnchor={handlePickAnchor}
          onClearAnchor={handleClearAnchor}
          onNearMe={handleNearMe}
          onNearMeOff={handleNearMeOff}
          onReset={handleReset}
          locating={geo.locating}
          nearMeActive={nearMeEffective && !!referenceOrigin}
          nearMeRadiusKm={nearMeRadiusKm}
          onRadiusChange={changeRadius}
        />
        {!isOnline && (
          <div className="offline-pill" role="status">
            <WifiOff size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>{tr("Ngoại tuyến — dữ liệu đã lưu")}</span>
          </div>
        )}
        <MobileSheet
          snap={sheetSnap}
          onSnapChange={setSheetSnap}
          headerAction={
            !pwa.installed && !activeTitle ? (
              <button
                type="button"
                className="m-sheet__install-btn"
                onClick={pwa.triggerInstall}
                aria-label={tr("Lưu app về điện thoại")}
              >
                <Download size={13} strokeWidth={2.4} aria-hidden="true" />
                <span>{tr("Lưu app")}</span>
              </button>
            ) : undefined
          }
          header={
            <div className="m-sheet__title">
              {activeTitle ? (
                <strong>{mode === 'stations' ? tr('Chi tiết trạm') : tr('Chi tiết') + ' · ' + tr(placeUnits[mode])}</strong>
              ) : (
                <>
                  {versionButton}<strong>{countLabel}</strong>
                  {mode === 'stations' && stations !== null && (
                    <span className="m-sheet__sub">
                      {withPowerCount.toLocaleString(locale)} {tr("có công suất")}
                    </span>
                  )}
                  {geo.error && nearMe && <span className="m-sheet__error"> · {tr(geo.error)}</span>}
                </>
              )}
            </div>
          }
        >
          {selectedStation ? (
            <StationDetail key={selectedStation.id}
              visitsSlot={visitsSlot} communitySlot={communitySlot}
              saved={saved.has(selectedStation.id)}
              onToggleSaved={() => toggleSaved(selectedStation.id)}
              station={selectedStation}
              distanceKm={referenceOrigin ? haversineKm(referenceOrigin, selectedStation) : undefined}
              datasetUpdatedAt={data?.updatedAt}
              canPreviewRoute={isRoutingConfigured() && isOnline}
              routePreview={routePreview?.targetId === selectedStation.id ? routePreview : null}
              routeLoading={routeLoading}
              routeError={routeError}
              onPreviewRoute={() =>
                handlePreviewRoute({
                  id: selectedStation.id,
                  lat: selectedStation.lat,
                  lng: selectedStation.lng,
                  vehicle: selectedStation.vehicle === 'bike' ? 'bike' : 'car'
                })
              }
              onClearRoute={handleClearRoute}
              onBack={backToList}
              onOpenPlace={handleOpenPlace}
              onOpenChargingApps={openChargingApps}
              onPrev={
                selectedStationIndex > 0
                  ? () =>
                      setSelection({
                        id: filteredStations[selectedStationIndex - 1].id,
                        origin: 'list'
                      })
                  : undefined
              }
              onNext={
                selectedStationIndex >= 0 && selectedStationIndex < filteredStations.length - 1
                  ? () =>
                      setSelection({
                        id: filteredStations[selectedStationIndex + 1].id,
                        origin: 'list'
                      })
                  : undefined
              }
              positionLabel={`${selectedStationIndex + 1}/${filteredStations.length}`}
            />
          ) : selectedPlace ? (
            <PlaceDetail key={selectedPlace.id}
              place={selectedPlace} communitySlot={placeSlot ?? ownerSlot}
              stations={stations ?? []}
              distanceKm={referenceOrigin ? haversineKm(referenceOrigin, selectedPlace) : undefined}
              canPreviewRoute={isRoutingConfigured() && isOnline}
              routePreview={routePreview?.targetId === selectedPlace.id ? routePreview : null}
              routeLoading={routeLoading}
              routeError={routeError}
              onPreviewRoute={() =>
                handlePreviewRoute({
                  id: selectedPlace.id,
                  lat: selectedPlace.lat,
                  lng: selectedPlace.lng
                })
              }
              onClearRoute={handleClearRoute}
              onBack={backToList}
              onOpenStation={handleOpenStation}
              onPrev={
                selectedPlaceIndex > 0
                  ? () =>
                      setSelection({
                        id: filteredPlaces[selectedPlaceIndex - 1].id,
                        origin: 'list'
                      })
                  : undefined
              }
              onNext={
                selectedPlaceIndex >= 0 && selectedPlaceIndex < filteredPlaces.length - 1
                  ? () =>
                      setSelection({
                        id: filteredPlaces[selectedPlaceIndex + 1].id,
                        origin: 'list'
                      })
                  : undefined
              }
              positionLabel={`${selectedPlaceIndex + 1}/${filteredPlaces.length}`}
            />
          ) : null}
          <div className="m-sheet__results" hidden={!!(selectedStation || selectedPlace)}>
              {mode === 'stations' && (
                <>
                  <NetworkScope
                    value={stationFilter.network}
                    vinfastCount={scopeCounts.vinfast}
                    othersCount={scopeCounts.others}
                    vehicle={vehicle}
                    vetcOnly={stationFilter.vetcPartner}
                    vetcCount={scopeCounts.vetc}
                    brand={stationFilter.brand} onQuick={quickNetwork}
                    onChange={switchScope}
                    onPickVehicle={() => setVehiclePickerOpen(true)}
                  />
                </>
              )}
              {mode === 'stations' ? (
                <StationList
                  saved={saved}
                  onToggleSaved={toggleSaved}
                  stations={filteredStations}
                  userLocation={referenceOrigin}
                  selectedId={null}
                  loading={stations === null}
                  onSelect={(id) => handleSelect({ id, origin: 'list' })}
                  onAddStation={auth.enabled ? openAddStation : undefined}
                  {...emptyStateProps}
                />
              ) : (
                <PlaceList
                  places={filteredPlaces}
                  userLocation={referenceOrigin}
                  selectedId={null}
                  loading={activePlaces === null}
                  onSelect={(id) => handleSelect({ id, origin: 'list' })}
                  {...emptyStateProps}
                />
              )}
          </div>
        </MobileSheet>
        {meOpen && (
          <MePage
            user={auth.user}
            loginEnabled={auth.enabled}
            signInBusy={auth.busy}
            vehicleLabel={vehicle?.label ?? null}
            tumlum={tumlum}
            onSignIn={() => void auth.signIn()}
            onOpenProfile={() => { track('community_open'); setProfileOpen(true) }}
            onPickVehicle={() => setVehiclePickerOpen(true)}
            onToggleTheme={toggleTheme}
            onOpenApps={openChargingApps}
          />
        )}
        {/* Hộp chọn Apple / Google luôn phải có mặt, thiếu nó thì iOS chỉ còn đăng nhập Apple. */}
        {auth.enabled && !auth.user && canSignInWithApple && <SignInChooser />}
        {pwa.guideOpen && <InstallGuideModal platform={pwa.platform} onClose={pwa.closeGuide} />}
        {profileOpen && auth.user && (
          <CommunityProfile
            user={auth.user}
            profile={community.displayProfile}
            reports={community.displayReports}
            stationName={(id) => stations?.find((s) => s.id === id)?.name ?? null}
            vehicle={vehicle}
            onSaveProfile={community.saveProfile}
            onPickVehicle={() => setVehiclePickerOpen(true)}
            onAddStation={() => openAddStation('profile')}
            onOpenStation={(id) => {
              setProfileOpen(false)
              handleOpenStation(id)
            }}
            onSignOut={() => {
              setProfileOpen(false)
              forgetCommunityCache()
              void auth.signOut()
            }}
            onDeleted={(outcome) => {
              setProfileOpen(false)
              forgetCommunityCache()
              community.notify(deletionDoneMessage(outcome))
            }}
            onClose={() => setProfileOpen(false)}
          />
        )}
        {addStation}
        {locationHelpDialog}
        {vehiclePickerOpen && (
          <VehiclePicker
            value={vehicle}
            signedIn={Boolean(auth.user)}
            loginEnabled={auth.enabled}
            vehiclePublic={community.profile?.vehiclePublic ?? false}
            bonusClaimed={community.profile?.vehicleBonus ?? false}
            onSave={saveVehicle}
            onSignIn={auth.signIn}
            onClose={() => setVehiclePickerOpen(false)}
          />
        )}
        {appsOpen && (
          <ChargingAppsModal
            brandCounts={brandCounts}
            onFilterBrand={handleFilterBrandFromApps}
            onClose={() => setAppsOpen(false)}
          />
        )}
        {community.toast && (
          <div className="cm-toast" role="status" key={community.toast.id}>
            {tr(community.toast.text)}
          </div>
        )}
      </div>
      {bottomNav}
      </div>
    )
  }

  // ---------- Desktop: sidebar + map ----------
  const showingDetail = Boolean(selectedStation || selectedPlace)
  const filtersHidden = collapsed || showingDetail
  return (
    <div className="app" data-theme={tumlum ? 'tumlum' : 'classic'}>
      <aside className="panel">
        {temporary && <div role="status">{tr("Chỉ lưu được trong phiên này")}</div>}
        {accountNotice && (
          <div role="status"><button type="button" className="account-notice" onClick={() => { setVehicleError(''); auth.clearError() }}>
            {tr(accountNotice)}
          </button></div>
        )}
        <header className="panel__header">
          <div className="panel__brand-row">
            <h1 className="panel__title">
              <span className="panel__title-icon" aria-hidden="true">
                <Zap size={17} strokeWidth={2.4} fill="currentColor" />
              </span>
              <span>{tr("Nằm Ngay")} <span className="wordmark-end">{tr("Mé Phải")}</span></span>
            </h1>
            <LanguageButton />
            {headerActions()}
            {!isNative && <a className="panel__home-link" href={language === 'en' ? '/?lang=en' : '/'} title={tr("Trang giới thiệu Nằm Ngay Mé Phải")} aria-label={tr("Trang chủ")}>
              <House size={17} aria-hidden="true" />
            </a>}
          </div>

          <div className="mode-tabs" role="tablist" aria-label={tr("Chọn loại địa điểm")}>
            <ModeTabs mode={mode} onChange={handleModeChange} />
          </div>

          {!isOnline && (
            <p className="panel__offline" role="status">
              <WifiOff size={13} strokeWidth={2.2} aria-hidden="true" />
              <span>{tr("Đang ngoại tuyến — dùng dữ liệu đã lưu")}</span>
            </p>
          )}

          <div className="browse-actions">
            <button onClick={() => {
              if (showingDetail) handleClearSelection()
              track(filtersHidden ? 'filters_expand' : 'filters_collapse')
              setCollapsed(!filtersHidden)
            }} aria-expanded={!filtersHidden} aria-controls="browse-filters">
              {filtersHidden ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
              {tr(filtersHidden ? 'Hiện bộ lọc' : 'Thu bộ lọc')}
            </button>
            <button className="trip-launch" onClick={() => setPlanning(true)}>
              <Route size={16} /> {tr("Lên lịch trình")}
            </button>
          </div>
          <div key={mode} id="browse-filters" hidden={filtersHidden}>
          <StatsBar mode={mode} stations={filteredStations} places={filteredPlaces} />

          {mode === 'stations' ? (
            <FilterBar
              filter={stationFilter}
              countries={countries}
              brands={brands} venueBrands={venueBrands}
              brandCounts={brandCounts}
              provinces={stationProvinces}
              localMatchCount={activeCount}
              searchFocus={referenceOrigin}
              anchorPoint={anchorPoint}
              searchInputRef={searchInputRef}
              onChange={updateStationFilter}
              onPickAnchor={handlePickAnchor}
              onClearAnchor={handleClearAnchor}
              onNearMe={handleNearMe}
              onReset={handleReset}
              locating={geo.locating}
              nearMeActive={nearMeEffective && !!referenceOrigin}
              nearMeRadiusKm={nearMeRadiusKm}
              onRadiusChange={changeRadius}
            />
          ) : (
            <PlaceFilterBar
              kind={mode}
              filter={placeFilter}
              countries={countries}
              provinces={placeProvinces}
              tags={placeTags}
              localMatchCount={activeCount}
              searchFocus={referenceOrigin}
              anchorPoint={anchorPoint}
              searchInputRef={searchInputRef}
              onChange={updatePlaceFilter}
              onPickAnchor={handlePickAnchor}
              onClearAnchor={handleClearAnchor}
              onNearMe={handleNearMe}
              onReset={handleReset}
              locating={geo.locating}
              nearMeActive={nearMeEffective && !!referenceOrigin}
              nearMeRadiusKm={nearMeRadiusKm}
              onRadiusChange={changeRadius}
            />
          )}

          {geo.error && nearMe && <p className="panel__geo-error">{tr(geo.error)}</p>}
          </div>
          <p hidden={showingDetail} className="panel__count" aria-live="polite">
            {versionButton}
            {countLabel}
            {data && mode === 'stations' && (
              <span className="panel__updated">
                {' '}
                {tr("· Tổng hợp")} {new Date(data.updatedAt).toLocaleDateString(locale)} {tr("· Theo đợt")}
              </span>
            )}
          </p>
        </header>

        <div className="panel__body">
          <div className="panel__results" inert={showingDetail}>
          {mode === 'stations' && (
            <>
              <NetworkScope
                value={stationFilter.network}
                vinfastCount={scopeCounts.vinfast}
                othersCount={scopeCounts.others}
                vehicle={vehicle}
                vetcOnly={stationFilter.vetcPartner}
                vetcCount={scopeCounts.vetc}
                brand={stationFilter.brand} onQuick={quickNetwork}
                onChange={switchScope}
                onPickVehicle={() => setVehiclePickerOpen(true)}
              />
            </>
          )}
          {mode === 'stations' ? (
            <StationList
              saved={saved}
              onToggleSaved={toggleSaved}
              stations={filteredStations}
              userLocation={referenceOrigin}
              selectedId={selection?.id ?? null}
              loading={stations === null}
              onSelect={(id) => setSelection({ id, origin: 'list' })}
              onAddStation={auth.enabled ? openAddStation : undefined}
              {...emptyStateProps}
            />
          ) : (
            <PlaceList
              places={filteredPlaces}
              userLocation={referenceOrigin}
              selectedId={selection?.id ?? null}
              loading={activePlaces === null}
              onSelect={(id) => setSelection({ id, origin: 'list' })}
              {...emptyStateProps}
            />
          )}

          </div>
          {selectedStation && (
            <div key={selectedStation.id}
              className="panel__detail-drawer"
              role="region"
              aria-label={`${tr('Chi tiết')} ${selectedStation.name}`}
            >
              <StationDetail
                visitsSlot={visitsSlot} communitySlot={communitySlot}
                saved={saved.has(selectedStation.id)}
                onToggleSaved={() => toggleSaved(selectedStation.id)}
                station={selectedStation}
                distanceKm={referenceOrigin ? haversineKm(referenceOrigin, selectedStation) : undefined}
                datasetUpdatedAt={data?.updatedAt}
                canPreviewRoute={isRoutingConfigured() && isOnline}
                routePreview={routePreview?.targetId === selectedStation.id ? routePreview : null}
                routeLoading={routeLoading}
                routeError={routeError}
                onPreviewRoute={() =>
                  handlePreviewRoute({
                    id: selectedStation.id,
                    lat: selectedStation.lat,
                    lng: selectedStation.lng,
                    vehicle: selectedStation.vehicle === 'bike' ? 'bike' : 'car'
                  })
                }
                onClearRoute={handleClearRoute}
                onBack={handleClearSelection}
                onOpenPlace={handleOpenPlace}
                onOpenChargingApps={openChargingApps}
                onPrev={
                  selectedStationIndex > 0
                    ? () =>
                        setSelection({
                          id: filteredStations[selectedStationIndex - 1].id,
                          origin: 'list'
                        })
                    : undefined
                }
                onNext={
                  selectedStationIndex >= 0 && selectedStationIndex < filteredStations.length - 1
                    ? () =>
                        setSelection({
                          id: filteredStations[selectedStationIndex + 1].id,
                          origin: 'list'
                        })
                    : undefined
                }
                positionLabel={`${selectedStationIndex + 1}/${filteredStations.length}`}
              />
            </div>
          )}

          {selectedPlace && (
            <div key={selectedPlace.id}
              className="panel__detail-drawer"
              role="region"
              aria-label={`${tr('Chi tiết')} ${selectedPlace.name}`}
            >
              <PlaceDetail
                place={selectedPlace} communitySlot={placeSlot ?? ownerSlot}
                stations={stations ?? []}
                distanceKm={referenceOrigin ? haversineKm(referenceOrigin, selectedPlace) : undefined}
                canPreviewRoute={isRoutingConfigured() && isOnline}
                routePreview={routePreview?.targetId === selectedPlace.id ? routePreview : null}
                routeLoading={routeLoading}
                routeError={routeError}
                onPreviewRoute={() =>
                  handlePreviewRoute({
                    id: selectedPlace.id,
                    lat: selectedPlace.lat,
                    lng: selectedPlace.lng
                  })
                }
                onClearRoute={handleClearRoute}
                onBack={handleClearSelection}
                onOpenStation={handleOpenStation}
                onPrev={
                  selectedPlaceIndex > 0
                    ? () =>
                        setSelection({
                          id: filteredPlaces[selectedPlaceIndex - 1].id,
                          origin: 'list'
                        })
                    : undefined
                }
                onNext={
                  selectedPlaceIndex >= 0 && selectedPlaceIndex < filteredPlaces.length - 1
                    ? () =>
                        setSelection({
                          id: filteredPlaces[selectedPlaceIndex + 1].id,
                          origin: 'list'
                        })
                    : undefined
                }
                positionLabel={`${selectedPlaceIndex + 1}/${filteredPlaces.length}`}
              />
            </div>
          )}
        </div>
      </aside>
      <main className="map-container">
        <MapView
          tumlum={tumlum}
          mode={mapView.mode}
          stations={filteredStations}
          places={mapView.places}
          showCafesOverlay={showCafesOverlay}
          onToggleCafesOverlay={() => { track('map_cafes', { enabled: !showCafesOverlay }); setShowCafesOverlay(v => !v) }}
          provinceFilter={mapView.provinceFilter}
          routeCoords={routePreview?.coordinates ?? null}
          anchorPoint={anchorPoint}
          selection={selection}
          userLocation={geo.location}
          nearMe={nearMe && !anchorPoint}
          onSelect={setSelection}
          onClearSelection={handleClearSelection}
          onUserLocation={handleUserLocation}
          onLocateError={handleMapLocateError}
          onAddStation={auth.enabled ? () => openAddStation('map') : undefined}
        />
        {mapLoadingPill}
      </main>
      {profileOpen && auth.user && (
        <CommunityProfile
          user={auth.user}
          profile={community.displayProfile}
          reports={community.displayReports}
          stationName={(id) => stations?.find((s) => s.id === id)?.name ?? null}
          vehicle={vehicle}
          onSaveProfile={community.saveProfile}
          onPickVehicle={() => setVehiclePickerOpen(true)}
          onAddStation={() => openAddStation('profile')}
          onOpenStation={(id) => {
            setProfileOpen(false)
            handleOpenStation(id)
          }}
          onSignOut={() => {
            setProfileOpen(false)
            forgetCommunityCache()
            void auth.signOut()
          }}
          onDeleted={(outcome) => {
            setProfileOpen(false)
            forgetCommunityCache()
            community.notify(deletionDoneMessage(outcome))
          }}
          onClose={() => setProfileOpen(false)}
        />
      )}
      {addStation}
      {locationHelpDialog}
      {vehiclePickerOpen && (
        <VehiclePicker
          value={vehicle}
          signedIn={Boolean(auth.user)}
          loginEnabled={auth.enabled}
          vehiclePublic={community.profile?.vehiclePublic ?? false}
          bonusClaimed={community.profile?.vehicleBonus ?? false}
          onSave={saveVehicle}
          onSignIn={auth.signIn}
          onClose={() => setVehiclePickerOpen(false)}
        />
      )}
      {appsOpen && (
        <ChargingAppsModal
          brandCounts={brandCounts}
          onFilterBrand={handleFilterBrandFromApps}
          onClose={() => setAppsOpen(false)}
        />
      )}
      {community.toast && (
        <div className="cm-toast" role="status" key={community.toast.id}>
          {tr(community.toast.text)}
        </div>
      )}
    </div>
  )
}

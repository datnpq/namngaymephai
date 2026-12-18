// Phần chỉ chạy trong app iOS/Android. main.tsx chỉ nạp file này ở bản build native,
// nên các plugin Capacitor bên dưới không lọt vào bản web.
import { SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core'
import { App } from '@capacitor/app'
import { AppLauncher } from '@capacitor/app-launcher'
import { Geolocation } from '@capacitor/geolocation'
import { Share } from '@capacitor/share'
import { nativePlatform } from '../platform.ts'
import { handleBack } from './back.ts'
import { emitAppLink, provideNative } from './bridge.ts'
import { refreshData } from './freshData.ts'
import { appleMapsUrl, isExternalHref, parseAppLink } from './links.ts'

const GEO_DENIED = 'App chưa được cấp quyền vị trí. Bạn bật lại trong Cài đặt › Ứng dụng › Nằm Ngay Mé Phải › Quyền nhé'
const GEO_OFF = 'Máy đang tắt định vị. Bạn bật Vị trí (GPS) rồi thử lại nhé'
const GEO_TIMEOUT = 'Chưa bắt được vị trí. Bạn ra chỗ thoáng hơn rồi thử lại nhé'
const GEO_FAILED = 'Không lấy được vị trí. Bạn thử lại sau ít phút nhé'

// Mã lỗi của @capacitor/geolocation (OS-PLUG-GLOC-00xx).
function geoMessage(err: unknown): string {
  const e = err as { code?: string; message?: string } | null
  const text = `${e?.code ?? ''} ${e?.message ?? ''}`
  if (/GLOC-0003|denied/i.test(text) && !/GLOC-0009/.test(text)) return GEO_DENIED
  if (/GLOC-00(07|09|16|17)|not enabled|disabled/i.test(text)) return GEO_OFF
  if (/GLOC-0010|time/i.test(text)) return GEO_TIMEOUT
  return GEO_FAILED
}

async function locate(): Promise<{ lat: number; lng: number }> {
  try {
    // checkPermissions ném lỗi khi máy tắt hẳn dịch vụ định vị.
    let status = await Geolocation.checkPermissions()
    const granted = () => status.location === 'granted' || status.coarseLocation === 'granted'
    if (!granted()) status = await Geolocation.requestPermissions()
    if (!granted()) throw new Error(GEO_DENIED)
    const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 })
    return { lat: pos.coords.latitude, lng: pos.coords.longitude }
  } catch (err) {
    const known = [GEO_DENIED, GEO_OFF, GEO_TIMEOUT].includes((err as Error)?.message)
    throw known ? err : new Error(geoMessage(err))
  }
}

async function share(opts: { title: string; text: string; url: string }): Promise<'shared' | 'cancelled'> {
  try {
    await Share.share({ ...opts, dialogTitle: 'Chia sẻ' })
    return 'shared'
  } catch (err) {
    if (/cancel/i.test((err as Error)?.message ?? '')) return 'cancelled'
    throw err
  }
}

let googleMapsOnIos: Promise<boolean> | null = null
function hasGoogleMapsOnIos(): Promise<boolean> {
  // Cần LSApplicationQueriesSchemes có "comgooglemaps" trong Info.plist; thiếu thì coi như chưa cài.
  googleMapsOnIos ??= AppLauncher.canOpenUrl({ url: 'comgooglemaps://' }).then((r) => r.value, () => false)
  return googleMapsOnIos
}

const webOpen = window.open.bind(window)

/** Mở link bằng app/trình duyệt của máy: Google Maps, Apple Maps, gọi điện, trang ngoài. */
async function openExternal(href: string): Promise<void> {
  let url = href
  if (nativePlatform === 'ios') {
    const apple = appleMapsUrl(href)
    if (apple && !(await hasGoogleMapsOnIos())) url = apple
  }
  try {
    const { completed } = await AppLauncher.openUrl({ url })
    if (completed) return
  } catch {
    // Thử cách dự phòng bên dưới.
  }
  // Dự phòng: Capacitor tự chuyển link ngoài (không thuộc app) sang trình duyệt của máy.
  if (/^https?:/i.test(url)) webOpen(url, '_blank')
}

function keepLinksOutOfWebView(): void {
  document.addEventListener(
    'click',
    (event) => {
      if (event.defaultPrevented) return
      const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!link || !isExternalHref(link.href, window.location.host)) return
      event.preventDefault()
      void openExternal(link.href)
    },
    { capture: true }
  )
  window.open = (url?: string | URL, target?: string, features?: string) => {
    const href = url ? new URL(String(url), window.location.href).href : ''
    if (href && isExternalHref(href, window.location.host)) {
      void openExternal(href)
      return null
    }
    return webOpen(url, target, features)
  }
}

function listenForBackButton(): void {
  void App.addListener('backButton', () => {
    // Ở màn hình gốc: đưa app xuống nền như các app Android khác, lần sau mở lại vẫn giữ nguyên bản đồ.
    if (!handleBack()) void App.minimizeApp()
  })
}

const LAUNCH_KEY = 'nnmp.launchUrl'
let lastLink = { url: '', at: 0 }

function openAppLink(url: string): void {
  const link = parseAppLink(url)
  if (!link) return
  // iOS có thể báo cùng một link qua cả getLaunchUrl lẫn appUrlOpen.
  if (url === lastLink.url && Date.now() - lastLink.at < 3000) return
  lastLink = { url, at: Date.now() }
  emitAppLink(link)
}

function listenForAppLinks(): void {
  void App.addListener('appUrlOpen', (event) => openAppLink(event.url))
  void App.getLaunchUrl().then((launch) => {
    if (!launch?.url) return
    // WebView tải lại trang thì không mở lại link cũ.
    try {
      if (sessionStorage.getItem(LAUNCH_KEY) === launch.url) return
      sessionStorage.setItem(LAUNCH_KEY, launch.url)
    } catch {
      // Không lưu được thì vẫn mở link.
    }
    openAppLink(launch.url)
  }, () => {})
}

export function initNative(): void {
  provideNative({
    share,
    locate,
    setStatusBarDark(dark) {
      // Dải nền dưới thanh trạng thái (native.css) đổi màu theo bản đồ.
      document.documentElement.classList.toggle('status-dark', dark)
      void SystemBars.setStyle({
        style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
        bar: SystemBarType.StatusBar
      }).catch(() => {})
    }
  })
  // Thanh điều hướng nằm trên bảng danh sách nền sáng.
  void SystemBars.setStyle({ style: SystemBarsStyle.Light, bar: SystemBarType.NavigationBar }).catch(() => {})
  keepLinksOutOfWebView()
  listenForBackButton()
  listenForAppLinks()
  // Chờ app hiện xong bản đồ rồi mới tải dữ liệu mới.
  setTimeout(() => void refreshData(), 8000)
}

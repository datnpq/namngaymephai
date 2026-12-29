// Phần chỉ chạy trong app iOS/Android. main.tsx chỉ nạp file này ở bản build native,
// nên các plugin Capacitor bên dưới không lọt vào bản web.
import { registerPlugin, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core'
import { App } from '@capacitor/app'
import { AppLauncher } from '@capacitor/app-launcher'
import { Geolocation } from '@capacitor/geolocation'
import { Share } from '@capacitor/share'
import { tr } from '../i18n/index.ts'
import { nativePlatform } from '../platform.ts'
import { LocationError, permissionProblem, pluginProblem } from '../utils/locationProblem.ts'
import { handleBack } from './back.ts'
import { emitAppLink, provideNative } from './bridge.ts'
import { refreshData } from './freshData.ts'
import { appleMapsUrl, isExternalHref, parseAppLink } from './links.ts'

// Android: MainActivity đăng ký plugin nhỏ này (AppSettingsPlugin.java). iOS mở bằng app-settings: bên dưới.
const AppSettings = registerPlugin<{ open(opts: { screen: 'app' | 'location' }): Promise<void> }>('AppSettings')

async function locate(): Promise<{ lat: number; lng: number }> {
  try {
    // checkPermissions ném lỗi khi máy tắt hẳn dịch vụ định vị.
    let status = await Geolocation.checkPermissions()
    if (permissionProblem(status)) status = await Geolocation.requestPermissions()
    const problem = permissionProblem(status)
    if (problem) throw new LocationError(problem)
    const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 })
    return { lat: pos.coords.latitude, lng: pos.coords.longitude }
  } catch (err) {
    throw err instanceof LocationError ? err : new LocationError(pluginProblem(err))
  }
}

async function watchLocation(onMove: (location: { lat: number; lng: number }) => void): Promise<() => void> {
  const id = await Geolocation.watchPosition({ enableHighAccuracy: true, timeout: 15000 }, (pos) => {
    if (pos) onMove({ lat: pos.coords.latitude, lng: pos.coords.longitude })
  })
  return () => void Geolocation.clearWatch({ id }).catch(() => {})
}

async function locationReady(): Promise<boolean> {
  try {
    return permissionProblem(await Geolocation.checkPermissions()) === null
  } catch {
    return false
  }
}

async function openSettings(screen: 'app' | 'location'): Promise<boolean> {
  try {
    if (nativePlatform === 'ios') {
      // Giá trị của UIApplication.openSettingsURLString: trang cài đặt của chính app này.
      // iOS không cho app mở thẳng trang bật/tắt định vị chung.
      return (await AppLauncher.openUrl({ url: 'app-settings:' })).completed
    }
    await AppSettings.open({ screen })
    return true
  } catch {
    return false
  }
}

async function share(opts: { title: string; text: string; url: string }): Promise<'shared' | 'cancelled'> {
  try {
    await Share.share({ ...opts, dialogTitle: tr('Chia sẻ') })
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
    watchLocation,
    locationReady,
    openSettings,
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

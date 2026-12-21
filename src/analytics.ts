// Gửi sự kiện GA4 qua Firebase Analytics. An toàn khi chạy test trong Node (không có window).
// Không gửi email, uid hay tọa độ người dùng.
import { canMeasure, cleanEntry, cohortEvent, entryType, safeLocation, safeReferrer } from './measurement.ts'
import { initAnalytics, logAnalyticsEvent } from './firebase.ts'

type Params = Record<string, string | number | boolean | undefined>

const queue: [string, Params?][] = []
let ready = false
let enabled = false
let fromHome = false

export function track(name: string, params?: Params): void {
  if (!enabled) return
  if (!ready) {
    if (queue.length < 50) queue.push([name, params])
    return
  }
  void send(name, params)
}

async function send(name: string, params?: Params) {
  try {
    await logAnalyticsEvent(name, params)
  } catch {
    // Bỏ qua khi Analytics bị chặn.
  }
}

// Gọi một lần lúc khởi động, sau khi Analytics đã bật.
function flushAnalyticsQueue(): void {
  ready = true
  for (const [name, params] of queue.splice(0)) void send(name, params)
}

export function startMeasurement(page: 'home' | 'app') {
  if (enabled || typeof window === 'undefined') return
  const url = new URL(window.location.href)
  const flag = url.searchParams.get('analytics')
  let excluded = flag === 'off'
  try {
    if (flag === 'off') localStorage.setItem('nnmp.noAnalytics', '1')
    if (flag === 'on') localStorage.removeItem('nnmp.noAnalytics')
    excluded ||= localStorage.getItem('nnmp.noAnalytics') === '1'
  } catch { /* Dùng cờ hiện tại khi trình duyệt chặn lưu trữ. */ }
  if (!canMeasure(url, import.meta.env.PROD, navigator.webdriver, excluded)) return
  const cleaned = cleanEntry(url)
  if (url.href !== cleaned) {
    try { window.history.replaceState(window.history.state, '', cleaned) } catch { return }
  }
  enabled = true
  const location = safeLocation(url, document.referrer)
  const referrer = safeReferrer(document.referrer)
  void initAnalytics(location, referrer).then(on => {
    if (!on) {
      enabled = false
      queue.length = 0
      return
    }
    flushAnalyticsQueue()
    try {
      const visit = cohortEvent(localStorage, Date.now())
      if (visit) track(visit)
    } catch { /* Không có bộ nhớ thì bỏ qua cohort. */ }
  })
  if (page === 'home') {
    track('home_view')
  } else {
    const entry = entryType(url)
    fromHome = document.referrer.split(/[?#]/)[0] === url.origin + '/' &&
      (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type !== 'reload'
    track('app_open', { entry_type: entry })
    if (fromHome) track('home_to_app', { entry_type: entry })
    if (matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone) {
      track('pwa_open')
    }
  }
  window.addEventListener('appinstalled', () => track('pwa_install'), { once: true })
  document.addEventListener('click', event => {
    const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!link) return
    if (page === 'home' && link.origin === url.origin && link.pathname === '/app/') {
      track('home_cta', { entry_type: entryType(new URL(link.href)) })
    } else if (link.hostname === 'www.google.com' && link.pathname.startsWith('/maps/search/')) {
      track('nearby_search')
    } else if (/google\.[^/]+\/maps|maps\.google\.|goo\.gl\/maps|maps\.app\.goo\.gl/.test(link.href)) {
      const source = link.matches('.meal-link') ? 'meal' : link.closest('.trip') ? 'trip' : 'map'
      track('get_directions', { entry_type: source })
      if (fromHome) track('home_to_directions')
    } else if (link.host && link.host !== url.host) {
      track('click_outbound', { link_domain: link.hostname })
    }
  }, { capture: true })
}

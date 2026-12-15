// Gửi sự kiện GA4 qua Firebase Analytics. An toàn khi chạy test trong Node (không có window).
// Không gửi email, uid hay tọa độ người dùng.
import { logAnalyticsEvent } from './firebase.ts'

type Params = Record<string, string | number | boolean | undefined>

const queue: [string, Params?][] = []
let ready = false

export function track(name: string, params?: Params): void {
  if (typeof window === 'undefined') return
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
export function flushAnalyticsQueue(): void {
  ready = true
  for (const [name, params] of queue.splice(0)) void send(name, params)
}

// Bắt mọi lần bấm link chỉ đường Google Maps mà không phải sửa từng component.
export function trackOutboundClicks(): void {
  if (typeof document === 'undefined') return
  document.addEventListener('click', (event) => {
    const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!link) return
    const href = link.href
    if (/google\.[^/]+\/maps|maps\.google\.|goo\.gl\/maps|maps\.app\.goo\.gl/.test(href)) {
      track('get_directions', { link_text: link.textContent?.trim().slice(0, 40) || undefined })
    } else if (link.host && link.host !== window.location.host) {
      track('click_outbound', { link_domain: link.host })
    }
  }, { capture: true })
}

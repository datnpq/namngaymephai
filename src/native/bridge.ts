// Cầu nối giữa code dùng chung và phần chỉ có trong app (src/native/index.ts).
// File này không import plugin nào, nên bản web không kéo theo code của app.
import { isNative } from '../platform.ts'
import type { AppLink } from './links.ts'

export interface NativeApi {
  /** Mở bảng chia sẻ của máy. */
  share(opts: { title: string; text: string; url: string }): Promise<'shared' | 'cancelled'>
  /** Xin quyền rồi lấy vị trí. Lỗi ném ra có sẵn câu tiếng Việt để hiện cho người dùng. */
  locate(): Promise<{ lat: number; lng: number }>
  /** Theo dõi vị trí khi đang đi. Trả về hàm để dừng. */
  watchLocation(onMove: (location: { lat: number; lng: number }) => void): Promise<() => void>
  /** Đã có quyền và máy đang bật định vị chưa (không hiện hộp xin quyền). */
  locationReady(): Promise<boolean>
  /** Mở trang cài đặt để bật quyền ('app') hoặc bật định vị của máy ('location'). */
  openSettings(screen: 'app' | 'location'): Promise<boolean>
  /** Nền dưới thanh trạng thái đang tối (bản đồ tối, vệ tinh) hay sáng. */
  setStatusBarDark(dark: boolean): void
}

let provide: (api: NativeApi) => void = () => {}
const ready = new Promise<NativeApi>((resolve) => {
  provide = resolve
})

export function provideNative(api: NativeApi): void {
  provide(api)
}

/** Trả về null trên web, hoặc khi phần native chưa nạp xong sau `timeoutMs`. */
export function nativeApi(timeoutMs = 4000): Promise<NativeApi | null> {
  if (!isNative) return Promise.resolve(null)
  return Promise.race([ready, new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs))])
}

export function setStatusBarDark(dark: boolean): void {
  if (!isNative) return
  void ready.then((api) => api.setStatusBarDark(dark))
}

// Link mở app (deep link): giữ lại cho tới khi App.tsx sẵn sàng nhận.
const waiting: AppLink[] = []
let listener: ((link: AppLink) => void) | null = null

export function emitAppLink(link: AppLink): void {
  if (listener) listener(link)
  else waiting.push(link)
}

export function onAppLink(fn: (link: AppLink) => void): () => void {
  listener = fn
  for (const link of waiting.splice(0)) fn(link)
  return () => {
    if (listener === fn) listener = null
  }
}

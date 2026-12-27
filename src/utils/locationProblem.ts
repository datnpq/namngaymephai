// Vì sao chưa lấy được vị trí, để màn hình hướng dẫn đúng cách sửa.
export type LocationProblem =
  /** Vừa từ chối nhưng máy vẫn cho hỏi lại (Android, lần đầu). */
  | 'declined'
  /** Đã chặn: máy không hỏi lại nữa, phải bật trong Cài đặt. */
  | 'denied'
  /** Máy đang tắt định vị cho mọi ứng dụng. */
  | 'off'
  | 'timeout'
  | 'failed'

export const LOCATION_MESSAGES: Record<LocationProblem, string> = {
  declined: 'App chưa có quyền vị trí. Bấm lại rồi chọn cho phép nhé',
  denied: 'App chưa có quyền vị trí. Bạn bật lại trong Cài đặt của máy nhé',
  off: 'Máy đang tắt định vị. Bạn bật Vị trí (GPS) rồi thử lại nhé',
  timeout: 'Chưa bắt được vị trí. Bạn ra chỗ thoáng hơn rồi thử lại nhé',
  failed: 'Không lấy được vị trí. Bạn thử lại sau ít phút nhé'
}

export class LocationError extends Error {
  problem: LocationProblem
  constructor(problem: LocationProblem) {
    super(LOCATION_MESSAGES[problem])
    this.problem = problem
  }
}

export function locationProblemOf(err: unknown): LocationProblem {
  return err instanceof LocationError ? err.problem : 'failed'
}

/** Mã lỗi của @capacitor/geolocation (OS-PLUG-GLOC-00xx). */
export function pluginProblem(err: unknown): LocationProblem {
  const e = err as { code?: string | number; message?: string } | null
  const text = `${e?.code ?? ''} ${e?.message ?? ''}`
  if (/GLOC-00(07|09|16|17)|not enabled|disabled/i.test(text)) return 'off'
  if (/GLOC-000[38]|denied|restricted/i.test(text)) return 'denied'
  if (/GLOC-0010|time/i.test(text)) return 'timeout'
  return 'failed'
}

/** Mã lỗi của trình duyệt (GeolocationPositionError.code). */
export function browserProblem(code: number): LocationProblem {
  return code === 1 ? 'denied' : code === 3 ? 'timeout' : 'failed'
}

/** Trả lời của hộp xin quyền: null là đã được phép. */
export function permissionProblem(status: { location: string; coarseLocation: string }): LocationProblem | null {
  const states = [status.location, status.coarseLocation]
  if (states.includes('granted')) return null
  return states.some((s) => s.startsWith('prompt')) ? 'declined' : 'denied'
}

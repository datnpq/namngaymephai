// Thu hồi quyền "Đăng nhập bằng Apple" khi xóa tài khoản (Apple yêu cầu, guideline 5.1.1(v)).
//
// Không dùng được hai hàm có sẵn:
//  - revokeAccessToken của plugin cần người dùng đăng nhập ở lớp Firebase gốc, mà app này chỉ đăng nhập ở
//    Firebase JS SDK (skipNativeAuth);
//  - revokeAccessToken của JS SDK luôn gửi loại ACCESS_TOKEN, còn iOS chỉ trả authorization code.
// Vì vậy gửi đúng yêu cầu mà Firebase iOS SDK gửi (RevokeTokenRequest.swift). Gọi qua CapacitorHttp để
// kèm được mã app như SDK gốc và không vướng CORS.
//
// Cần khai Services ID, Team ID và khóa Apple trong Firebase console, xem docs/native/apple-signin.md.
export const REVOKE_URL = 'https://identitytoolkit.googleapis.com/v2/accounts:revokeToken'
const BUNDLE_ID = 'com.namngaymephai.app'

export function revokeRequest(apiKey: string, idToken: string, authorizationCode: string) {
  return {
    url: `${REVOKE_URL}?key=${encodeURIComponent(apiKey)}`,
    headers: { 'Content-Type': 'application/json', 'X-Ios-Bundle-Identifier': BUNDLE_ID },
    data: { providerId: 'apple.com', tokenType: 'CODE', token: authorizationCode, idToken }
  }
}

/** true: Apple đã thu hồi. false: không thu hồi được, người dùng phải tự gỡ trong Cài đặt. Không bao giờ ném lỗi. */
export async function revokeAppleAccess(apiKey: string, idToken: string, authorizationCode: string): Promise<boolean> {
  try {
    const { CapacitorHttp } = await import('@capacitor/core')
    const res = await CapacitorHttp.post({
      ...revokeRequest(apiKey, idToken, authorizationCode),
      connectTimeout: 10_000,
      readTimeout: 10_000
    })
    if (res.status >= 200 && res.status < 300) return true
    // Chỉ ghi mã lỗi để tìm nguyên nhân trên máy thật, không bao giờ ghi token.
    console.warn('Apple revoke failed', res.status, (res.data as { error?: { message?: string } } | null)?.error?.message ?? '')
    return false
  } catch {
    return false
  }
}

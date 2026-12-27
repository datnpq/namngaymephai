import type { FirebaseApp, FirebaseOptions } from 'firebase/app'
import type { Analytics } from 'firebase/analytics'
import type { Auth, User } from 'firebase/auth'
import { isNative, nativePlatform } from './platform.ts'

// Cấu hình web của Firebase lấy từ .env.local. Thiếu thì app vẫn chạy, chỉ tắt Firebase.
// `?? {}` để file vẫn import được khi chạy test trong Node.
const env: Partial<ImportMetaEnv> = import.meta.env ?? {}
const config: FirebaseOptions = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID
}

export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId)
// Nút đăng nhập chỉ hiện khi bật cờ này (cần Firestore đã tạo và có rules).
export const isLoginEnabled = isFirebaseConfigured && env.VITE_ENABLE_LOGIN === '1'

let appPromise: Promise<FirebaseApp> | null = null

// Tải SDK theo kiểu lazy để không làm nặng bundle chính.
export function getFirebaseApp(): Promise<FirebaseApp> {
  if (!isFirebaseConfigured) return Promise.reject(new Error('Firebase chưa được cấu hình'))
  appPromise ??= import('firebase/app').then(({ initializeApp }) => initializeApp(config))
  return appPromise
}

// ---------- Analytics (GA4) ----------

let analytics: Analytics | null = null

// Chỉ bật Analytics ở bản production và khi trình duyệt hỗ trợ.
export async function initAnalytics(page_location: string, page_referrer: string): Promise<boolean> {
  if (!env.PROD || !isFirebaseConfigured || !config.measurementId) return false
  try {
    const { initializeAnalytics, isSupported } = await import('firebase/analytics')
    if (!(await isSupported())) return false
    analytics = initializeAnalytics(await getFirebaseApp(), {
      config: { page_location, page_referrer, allow_google_signals: false, allow_ad_personalization_signals: false }
    })
    return true
  } catch {
    // Analytics bị chặn (adblock, ngoại tuyến) thì bỏ qua.
    return false
  }
}

export async function logAnalyticsEvent(
  name: string,
  params?: Record<string, string | number | boolean | undefined>
): Promise<void> {
  if (!analytics) return
  const { logEvent } = await import('firebase/analytics')
  logEvent(analytics, name, params)
}

// ---------- Đăng nhập Google / Apple ----------

export type SignInMethod = 'google' | 'apple'

// "Đăng nhập bằng Apple" chỉ có trong app iOS (App Store bắt buộc khi đã có đăng nhập Google).
export const canSignInWithApple = isNative && nativePlatform === 'ios'

export interface AuthUser {
  uid: string
  /** Tài khoản có gắn Apple: đổi câu chữ và cách xác nhận lại khi xóa. */
  method: SignInMethod
  name: string
  photoUrl: string | null
}

const SESSION_FLAG = 'nnmp.signedIn'

// Chỉ tải firebase/auth lúc khởi động nếu lần trước đã đăng nhập.
export function hadSession(): boolean {
  try {
    return localStorage.getItem(SESSION_FLAG) === '1'
  } catch {
    return false
  }
}

function setSessionFlag(on: boolean) {
  try {
    if (on) localStorage.setItem(SESSION_FLAG, '1')
    else localStorage.removeItem(SESSION_FLAG)
  } catch {
    // Không lưu được cờ thì lần sau phải đăng nhập lại, không sao.
  }
}

let authPromise: Promise<Auth> | null = null

export async function getAuthInstance(): Promise<Auth> {
  authPromise ??= (async () => {
    const { getAuth, initializeAuth, indexedDBLocalPersistence } = await import('firebase/auth')
    const app = await getFirebaseApp()
    // Trong app (WebView), getAuth() dựng sẵn bộ xử lý popup/redirect vốn không chạy được:
    // khởi tạo thẳng với lưu phiên IndexedDB.
    if (isNative) {
      try {
        return initializeAuth(app, { persistence: indexedDBLocalPersistence })
      } catch {
        return getAuth(app)
      }
    }
    return getAuth(app)
  })()
  return authPromise
}

// Apple có thể không đưa tên và không bao giờ đưa ảnh: luôn có tên dự phòng, ảnh để null.
function toAuthUser(user: User): AuthUser {
  const viaApple = user.providerData.some((p) => p.providerId === 'apple.com')
  const fallback = viaApple ? 'Tài khoản Apple' : 'Tài khoản Google'
  return { uid: user.uid, method: viaApple ? 'apple' : 'google', name: user.displayName?.trim() || fallback, photoUrl: user.photoURL || null }
}

// Khi đăng nhập Apple lần đầu, tên được ghi vào hồ sơ ngay sau khi đăng nhập xong.
// Chờ bước đó rồi mới báo người dùng ra ngoài, để tên (và token gửi máy chủ) đã đầy đủ.
let profileSettling: Promise<void> | null = null

export async function watchAuth(callback: (user: AuthUser | null) => void): Promise<() => void> {
  const { onAuthStateChanged } = await import('firebase/auth')
  const auth = await getAuthInstance()
  let stopped = false
  const stop = onAuthStateChanged(auth, (user) => {
    setSessionFlag(Boolean(user))
    if (!user) return callback(null)
    if (!profileSettling) return callback(toAuthUser(user))
    void profileSettling.then(() => {
      const current = auth.currentUser
      if (!stopped && current?.uid === user.uid) callback(toAuthUser(current))
    })
  })
  return () => {
    stopped = true
    stop()
  }
}

export async function signInWithGoogle(): Promise<void> {
  const { GoogleAuthProvider, signInWithCredential, signInWithPopup } = await import('firebase/auth')
  if (isNative) {
    // App: đăng nhập bằng màn hình Google gốc của máy, rồi đưa token cho Firebase JS SDK
    // để getIdToken() và API Community dùng y như trên web.
    const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication')
    const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true })
    const idToken = result.credential?.idToken
    if (!idToken) throw Object.assign(new Error('missing id token'), { code: 'auth/native-no-token' })
    await signInWithCredential(await getAuthInstance(), GoogleAuthProvider.credential(idToken))
  } else {
    await signInWithPopup(await getAuthInstance(), new GoogleAuthProvider())
  }
  setSessionFlag(true)
}

export async function signInWithApple(): Promise<void> {
  if (!canSignInWithApple) {
    throw Object.assign(new Error('Sign in with Apple is only available in the iOS app'), { code: 'auth/operation-not-supported-in-this-environment' })
  }
  const { OAuthProvider, signInWithCredential, updateProfile } = await import('firebase/auth')
  // Màn hình "Đăng nhập bằng Apple" gốc của iOS. Plugin tự tạo nonce, gửi bản băm SHA-256 cho Apple
  // và trả lại nonce gốc để Firebase JS SDK đối chiếu với ID token.
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication')
  const result = await FirebaseAuthentication.signInWithApple({ skipNativeAuth: true })
  const idToken = result.credential?.idToken
  const rawNonce = result.credential?.nonce
  if (!idToken || !rawNonce) throw Object.assign(new Error('missing id token'), { code: 'auth/native-no-token' })

  let settled = () => {}
  profileSettling = new Promise<void>((resolve) => { settled = resolve })
  try {
    const credential = new OAuthProvider('apple.com').credential({ idToken, rawNonce })
    const { user } = await signInWithCredential(await getAuthInstance(), credential)
    // Apple chỉ đưa tên ở lần cấp quyền đầu tiên và tên không nằm trong ID token: tự ghi vào hồ sơ
    // Firebase, rồi làm mới token để máy chủ Community thấy tên khi tạo biệt danh.
    const appleName = result.user?.displayName?.trim()
    if (appleName && !user.displayName) {
      try {
        await updateProfile(user, { displayName: appleName })
        await user.getIdToken(true)
      } catch {
        // Không ghi được tên thì vẫn đăng nhập bình thường với tên dự phòng.
      }
    }
  } finally {
    profileSettling = null
    settled()
  }
  setSessionFlag(true)
}

// Token để gọi API Community trên Cloudflare (máy chủ tự kiểm tra chữ ký).
export async function getIdToken(): Promise<string | null> {
  const user = (await getAuthInstance()).currentUser
  return user ? user.getIdToken() : null
}

export async function signOutUser(): Promise<void> {
  const { signOut } = await import('firebase/auth')
  await signOut(await getAuthInstance())
  if (isNative) {
    const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication')
    await FirebaseAuthentication.signOut().catch(() => {})
  }
  setSessionFlag(false)
}

export function authErrorMessage(error: unknown): string | null {
  const code = (error as { code?: string } | null)?.code ?? ''
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null
  const message = String((error as { message?: string } | null)?.message ?? '')
  // Người dùng tự đóng màn hình đăng nhập trong app, hoặc bấm đăng nhập lần nữa khi màn hình cũ còn mở.
  if (/cancel|replaced by a newer call/i.test(message)) return null
  // App Android: máy chưa có tài khoản Google nào (Credential Manager trả "No credentials available").
  if (code === 'CREDENTIAL_NOT_AVAILABLE' || /no credentials available/i.test(message)) {
    return 'Máy chưa có tài khoản Google. Thêm tài khoản trong Cài đặt của máy rồi thử lại nhé.'
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'Email này đã gắn với một cách đăng nhập khác. Bạn thử nút đăng nhập còn lại nhé.'
  }
  if (code === 'auth/popup-blocked') return 'Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép popup rồi thử lại.'
  if (code === 'auth/network-request-failed') return 'Không có mạng, chưa đăng nhập được.'
  return 'Đăng nhập chưa thành công, thử lại sau nhé.'
}

// ---------- Đồng bộ trạm đã lưu (Firestore: users/{uid}) ----------

export async function savedStationStore(uid: string) {
  const { getFirestore, doc, onSnapshot, setDoc, arrayUnion, arrayRemove, serverTimestamp } =
    await import('firebase/firestore')
  const ref = doc(getFirestore(await getFirebaseApp()), 'users', uid)
  return {
    watch(receive: (ids: string[]) => void, error: () => void) {
      return onSnapshot(ref, { includeMetadataChanges: true }, snap => {
        // Không dùng bản cache cũ hoặc bản ghi tạm để xác nhận đã đồng bộ.
        if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return
        const ids: unknown = snap.data()?.savedStations
        receive(Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [])
      }, error)
    },
    change(ids: string[], add: boolean) {
      return setDoc(ref, {
        savedStations: add ? arrayUnion(...ids) : arrayRemove(...ids),
        updatedAt: serverTimestamp()
      }, { merge: true })
    }
  }
}

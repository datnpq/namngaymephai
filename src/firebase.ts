import type { FirebaseApp, FirebaseOptions } from 'firebase/app'
import type { Analytics } from 'firebase/analytics'
import type { Auth } from 'firebase/auth'
import { isNative } from './platform.ts'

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
export async function initAnalytics(): Promise<boolean> {
  if (!env.PROD || !isFirebaseConfigured || !config.measurementId) return false
  try {
    const { getAnalytics, isSupported } = await import('firebase/analytics')
    if (!(await isSupported())) return false
    analytics = getAnalytics(await getFirebaseApp())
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

// ---------- Đăng nhập Google ----------

export interface AuthUser {
  uid: string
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

export async function watchAuth(callback: (user: AuthUser | null) => void): Promise<() => void> {
  const { onAuthStateChanged } = await import('firebase/auth')
  return onAuthStateChanged(await getAuthInstance(), (user) => {
    setSessionFlag(Boolean(user))
    callback(user ? { uid: user.uid, name: user.displayName ?? 'Tài khoản Google', photoUrl: user.photoURL } : null)
  })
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
  if (/cancel/i.test(message)) return null // người dùng tự đóng màn hình đăng nhập trong app
  if (code === 'auth/popup-blocked') return 'Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép popup rồi thử lại.'
  if (code === 'auth/network-request-failed') return 'Không có mạng, chưa đăng nhập được.'
  return 'Đăng nhập chưa thành công, thử lại sau nhé.'
}

// ---------- Đồng bộ trạm đã lưu (Firestore: users/{uid}) ----------

async function userDoc(uid: string) {
  const { getFirestore, doc } = await import('firebase/firestore/lite')
  return doc(getFirestore(await getFirebaseApp()), 'users', uid)
}

export async function loadCloudSaved(uid: string): Promise<string[]> {
  const { getDoc } = await import('firebase/firestore/lite')
  const snap = await getDoc(await userDoc(uid))
  const ids: unknown = snap.exists() ? snap.data().savedStations : []
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
}

export async function saveCloudSaved(uid: string, ids: string[]): Promise<void> {
  const { setDoc, serverTimestamp } = await import('firebase/firestore/lite')
  await setDoc(await userDoc(uid), { savedStations: ids, updatedAt: serverTimestamp() }, { merge: true })
}

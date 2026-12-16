import { useEffect, useState, useSyncExternalStore } from 'react'
import type { AuthUser, SignInMethod } from '../firebase'
import {
  authErrorMessage,
  canSignInWithApple,
  hadSession,
  isLoginEnabled,
  signInWithApple,
  signInWithGoogle,
  signOutUser,
  watchAuth
} from '../firebase'
import { track } from '../analytics'

// ---------- Hộp chọn cách đăng nhập (chỉ dùng trong app iOS) ----------
// Nút "Đăng nhập" nằm ở nhiều nơi (thanh trên, báo cáo trạm, Xe của tôi) và đều gọi signIn().
// Trên iOS, signIn() mở hộp chọn Apple / Google; hộp này do AccountButton vẽ ra.

let pendingChoice: ((method: SignInMethod | null) => void) | null = null
const chooserListeners = new Set<() => void>()

function notifyChooser() {
  chooserListeners.forEach((listener) => listener())
}

function subscribeChooser(listener: () => void) {
  chooserListeners.add(listener)
  return () => {
    chooserListeners.delete(listener)
  }
}

function askSignInMethod(): Promise<SignInMethod | null> {
  // Không có nơi nào vẽ hộp chọn thì đi thẳng tới Apple, đúng yêu cầu của App Store.
  if (chooserListeners.size === 0) return Promise.resolve('apple')
  pendingChoice?.(null)
  return new Promise((resolve) => {
    pendingChoice = resolve
    notifyChooser()
  })
}

function answerSignInMethod(method: SignInMethod | null) {
  const resolve = pendingChoice
  pendingChoice = null
  notifyChooser()
  resolve?.(method)
}

/** Cho AccountButton: hộp chọn có đang mở không, và trả lời lựa chọn (null = đóng). */
export function useSignInChooser() {
  const open = useSyncExternalStore(subscribeChooser, () => pendingChoice !== null, () => false)
  return { open, choose: answerSignInMethod }
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [watching, setWatching] = useState(() => isLoginEnabled && hadSession())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!watching) return
    let unsubscribe: (() => void) | undefined
    let cancelled = false
    watchAuth(setUser).then((stop) => {
      if (cancelled) stop()
      else unsubscribe = stop
    }).catch(() => setWatching(false))
    return () => {
      cancelled = true
      unsubscribe?.()
    }
  }, [watching])

  // Nhiều nơi gắn thẳng signIn vào onClick nên tham số có thể là sự kiện click:
  // chỉ nhận đúng hai giá trị 'apple' / 'google'.
  async function signIn(requested?: unknown) {
    if (busy) return
    setError(null)
    let method: SignInMethod | null
    if (requested === 'apple' || requested === 'google') method = requested
    else method = canSignInWithApple ? await askSignInMethod() : 'google'
    if (!method) return
    setBusy(true)
    try {
      if (method === 'apple') await signInWithApple()
      else await signInWithGoogle()
      setWatching(true)
      // Chỉ gửi tên cách đăng nhập, không kèm thông tin cá nhân.
      track('login', { method: method === 'apple' ? 'Apple' : 'Google' })
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    setBusy(true)
    try {
      await signOutUser()
      setUser(null)
      track('logout')
    } finally {
      setBusy(false)
    }
  }

  return { enabled: isLoginEnabled, user, busy, error, signIn, signOut, clearError: () => setError(null) }
}

import { useEffect, useState } from 'react'
import type { AuthUser } from '../firebase'
import { authErrorMessage, hadSession, isLoginEnabled, signInWithGoogle, signOutUser, watchAuth } from '../firebase'
import { track } from '../analytics'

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

  async function signIn() {
    setBusy(true)
    setError(null)
    try {
      await signInWithGoogle()
      setWatching(true)
      track('login', { method: 'Google' })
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

import { track } from '../analytics'
import { useCallback, useEffect, useState } from 'react'
import { detectInstallPlatform, type InstallPlatform } from '../utils/pwa'
import { isNative } from '../platform'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'mephai_install_dismissed_at'
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false
  if (isNative) return true // đã là app rồi, khỏi mời cài
  if (window.matchMedia('(display-mode: standalone)').matches) return true
  return (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function isRecentlyDismissed(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY)
    if (!raw) return false
    const ts = Number(raw)
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_TTL_MS
  } catch {
    return false
  }
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(() => isStandaloneMode())
  const [dismissed, setDismissed] = useState(() => isRecentlyDismissed())
  const [guideOpen, setGuideOpen] = useState(false)
  const [platform] = useState<InstallPlatform>(() =>
    typeof navigator !== 'undefined'
      ? detectInstallPlatform(navigator.userAgent, navigator.maxTouchPoints)
      : 'android-or-other'
  )

  useEffect(() => {
    const mql = window.matchMedia('(display-mode: standalone)')
    const onDisplayChange = (e: MediaQueryListEvent) => {
      if (e.matches) setInstalled(true)
    }
    mql.addEventListener('change', onDisplayChange)

    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }
    const onAppInstalled = () => {
      setInstalled(true)
      setDeferredPrompt(null)
      setGuideOpen(false)
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onAppInstalled)
    return () => {
      mql.removeEventListener('change', onDisplayChange)
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onAppInstalled)
    }
  }, [])

  const triggerInstall = useCallback(async () => {
    track('pwa_install_click')
    if (deferredPrompt) {
      await deferredPrompt.prompt()
      const choice = await deferredPrompt.userChoice
      track('pwa_prompt_' + choice.outcome)
      if (choice.outcome === 'accepted') {
        setInstalled(true)
      }
      setDeferredPrompt(null)
      return
    }
    track('pwa_guide')
    setGuideOpen(true)
  }, [deferredPrompt])

  const dismiss = useCallback(() => {
    setDismissed(true)
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()))
    } catch {
      /* ignore storage errors */
    }
  }, [])

  return {
    installed,
    showBanner: !installed && !dismissed,
    canInstallButton: !installed,
    canNativePrompt: deferredPrompt !== null,
    platform,
    guideOpen,
    openGuide: () => { track('pwa_guide'); setGuideOpen(true) },
    closeGuide: () => setGuideOpen(false),
    triggerInstall,
    dismiss
  }
}

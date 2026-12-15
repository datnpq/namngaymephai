export type InstallPlatform = 'ios-safari' | 'in-app' | 'android-or-other'

const IN_APP_RE = /\b(FBAN|FBAV|FBIOS|Messenger|Zalo|Line|Instagram|Musical_ly|BytedanceWebview|TikTok)\b/i

export function detectInstallPlatform(ua: string, maxTouchPoints = 0): InstallPlatform {
  if (IN_APP_RE.test(ua)) return 'in-app'
  const isIos = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1)
  if (isIos) {
    const isAltIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)
    return isAltIosBrowser ? 'android-or-other' : 'ios-safari'
  }
  return 'android-or-other'
}

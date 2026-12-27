export interface Listing { id: number; place: string; hours: string }
export interface Claim extends Listing {
  status: 'pending' | 'verified' | 'rejected' | 'revoked'
  challenge: string | null
}
export const pilotTag = 'Quán thí điểm · TP.HCM'

export function validHours(value: unknown): value is string {
  return typeof value === 'string' && (value === '' || value === '24/7' ||
    /^(?:[01]\d|2[0-3]):[0-5]\d–(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) && value.slice(0,5) !== value.slice(-5))
}

export function proofPage(value: unknown) {
  if (typeof value !== 'string' || value.length > 350 || !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s?#]*)?$/i.test(value)) return null
  try {
    const url = new URL(value)
    if (url.hostname.endsWith('.local') || url.href.length > 450) return null
    return url.href
  } catch { return null }
}

export function validPhoto(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 512 || value.length > 180000 || !value.startsWith('/9j/')) return false
  try { return atob(value).endsWith('\xff\xd9') } catch { return false }
}

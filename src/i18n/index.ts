import messages from './en.json' with { type: 'json' }

export type Language = 'vi' | 'en'
const key = 'nnmp.language'
const english = new Map<string,string>(Object.entries(messages))
export function resolveLanguage(query: string | null, stored: string | null): Language {
  if (query === 'vi' || query === 'en') return query
  return stored === 'en' ? 'en' : 'vi'
}
function initialLanguage() {
  if (typeof window === 'undefined') return 'vi'
  const requested = new URLSearchParams(location.search).get('lang')
  let stored = null
  try { stored = localStorage.getItem(key) } catch { /* private browsing */ }
  return resolveLanguage(requested, stored)
}
export let language = initialLanguage()
export let locale = language === 'en' ? 'en-GB' : 'vi-VN'

export function setLanguage(next: Language) {
  language = next
  locale = next === 'en' ? 'en-GB' : 'vi-VN'
  if (typeof document === 'undefined') return
  document.documentElement.lang = next
  try { localStorage.setItem(key, next) } catch { /* URL still works */ }
  const url = new URL(location.href)
  if (next === 'en' || url.searchParams.has('lang')) {
    url.searchParams.set('lang',next)
    history.replaceState(history.state,'',url)
  }
  const app = !!document.getElementById('root')
  const brand = next === 'en' ? 'Local Right' : 'Nằm Ngay Mé Phải'
  document.title = next === 'en'
    ? app ? 'EV charging map — Local Right' : 'Local Right — EV chargers and road trips in Vietnam'
    : app ? 'Bản đồ trạm sạc EV — Nằm Ngay Mé Phải' : 'Nằm Ngay Mé Phải — Tìm trạm sạc và lên lịch trình xe điện'
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name],meta[property]')) {
    const name = meta.getAttribute('property') || meta.name
    if (name === 'og:locale') meta.content = next === 'en' ? 'en_GB' : 'vi_VN'
    if (name === 'og:site_name' || name === 'apple-mobile-web-app-title') meta.content = brand
    if (name === 'og:title') meta.content = document.title
    if (name === 'description' || name === 'og:description') {
      meta.dataset.original ??= meta.content
      meta.content = next === 'vi' ? meta.dataset.original :
        'Find EV chargers, battery swaps, fuel, cafés and campsites in Vietnam. Plan charging stops based on your car and battery level.'
    }
  }
}

// Only translate UI copy. Never use the translated text as a filter value or ID.
export function englishLabel(label: string) {
  return english.get(label) ?? label
}
export function tr<T>(value: T): T extends string ? string : T
export function tr(value: unknown): unknown {
  if (language === 'vi' || typeof value !== 'string') return value
  const exact = (text: string) => {
    const match = english.get(text.trim().replace(/\s+/g, ' '))
    return match === undefined ? text : text.replace(text.trim(), () => match)
  }
  const unknownModel = ' (chưa rõ mẫu)'
  if (value.endsWith(unknownModel)) {
    return exact(value.slice(0, -unknownModel.length)) + exact(unknownModel)
  }
  const translated = exact(value)
  if (translated !== value) return translated

  // Prefer whole phrases (including punctuation) before translating joined labels.
  function interpolate(text: string): string {
    return text.split(/(\bGoogle\b|\bApple\b|\d+(?:[.,]\d+)?(?: km\b| m\b)?)/).map(exact).join('')
  }
  const parts = interpolate(value)
  const result = parts.includes(' · ') && /[ạ-ỹđĐà-ü]/u.test(parts)
    ? parts.split(' · ').map(part => english.get(part) ?? interpolate(part)).join(' · ')
    : parts
  return result.replace(/(\d)g\b/g, '$1h').replace(/(\d)p\b/g, '$1m')
    .replace(/(^|[^\d.,])1 (charging stops|charging points|stations|chargers|reports|ports|stops|contributors|cafés|places to eat|outdoor spots|swap stations|fuel stations|nearby sites|optional food stops|food suggestions|connectors|new stations|charger reports)\b/g,
      (_, before: string, plural: string) => before + '1 ' + (plural === 'places to eat' ? 'place to eat' : plural.slice(0,-1)))
}

// Only generated campsite labels are translated. Preserve the original province and business names.
export function placeName(place: { name: string; kind: string; province?: string | null }) {
  const { name, kind, province } = place
  if (language !== 'en' || kind !== 'camping' || !province) return name
  const label = name.split(' · ')[0]
  return label.startsWith('Điểm ') && name === label + ' · ' + province
    ? englishLabel(label) + ' · ' + province : name
}

// Static landing page and release dialog only. React uses tr() at render time.
export function localizeStatic(root: HTMLElement) {
  if (language !== 'en') return
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    if (node.parentElement?.matches('script,style')) continue
    const text = node.nodeValue ?? ''
    const copy = english.get(text.trim().replace(/\s+/g,' '))
    if (copy) node.nodeValue = text.replace(text.trim(), () => copy)
  }
  for (const el of root.querySelectorAll('[aria-label],[alt],[title]')) {
    for (const a of ['aria-label','alt','title']) {
      const value = el.getAttribute(a)
      if (value) el.setAttribute(a,tr(value))
    }
  }
}

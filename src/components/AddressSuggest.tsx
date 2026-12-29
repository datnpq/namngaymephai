import { tr } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import { Loader2, MapPin, Search } from 'lucide-react'
import {
  isRoutingConfigured,
  resolveSuggestionPoint,
  searchAddressSuggestions,
  type AnchorPoint,
  type PlaceSuggestion
} from '../utils/navigation'

const NO_MATCH = 'Không tìm thấy địa chỉ này. Thử thêm tên đường, quận hoặc tỉnh.'
const NO_SEARCH = 'Chưa tìm được địa chỉ. Kiểm tra kết nối rồi thử lại.'
const NO_POINT = 'Chưa lấy được vị trí của địa chỉ này. Thử lại hoặc chọn địa chỉ khác.'

interface AddressSuggestProps {
  query: string
  localMatchCount: number
  focus?: { lat: number; lng: number } | null
  variant?: 'desktop' | 'mobile'
  onPickAnchor: (anchor: AnchorPoint) => void
}

export function AddressSuggest({
  query,
  localMatchCount,
  focus,
  variant = 'desktop',
  onPickAnchor
}: AddressSuggestProps) {
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([])
  const [loading, setLoading] = useState(false)
  const [resolvingId, setResolvingId] = useState<string | null>(null)
  // Tìm xong mà không có gì để chọn: nói rõ vì sao thay vì để trống.
  const [notice, setNotice] = useState('')
  const [manualTriggered, setManualTriggered] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const trimmed = query.trim()
  const enabled = isRoutingConfigured() && trimmed.length >= 3

  function show(found: PlaceSuggestion[] | null) {
    setSuggestions(found ?? [])
    setNotice(!found || !navigator.onLine ? NO_SEARCH : found.length ? '' : NO_MATCH)
  }

  useEffect(() => {
    setManualTriggered(false)
    setSuggestions([])
    setNotice('')
    abortRef.current?.abort()
    if (!enabled || localMatchCount > 0) return

    const timer = setTimeout(async () => {
      const ctrl = new AbortController()
      abortRef.current = ctrl
      setLoading(true)
      try {
        const res = await searchAddressSuggestions(trimmed, {
          focus: focus ?? undefined,
          signal: ctrl.signal
        })
        if (!ctrl.signal.aborted) show(res)
      } catch {
        if (!ctrl.signal.aborted) show(null)
      } finally {
        if (!ctrl.signal.aborted) setLoading(false)
      }
    }, 420)

    return () => {
      clearTimeout(timer)
      abortRef.current?.abort()
    }
  }, [trimmed, enabled, localMatchCount, focus])

  if (!enabled) return null

  const triggerManualSearch = async () => {
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setManualTriggered(true)
    setLoading(true)
    try {
      const res = await searchAddressSuggestions(trimmed, {
        focus: focus ?? undefined,
        signal: ctrl.signal
      })
      if (!ctrl.signal.aborted) show(res)
    } catch {
      if (!ctrl.signal.aborted) show(null)
    } finally {
      if (!ctrl.signal.aborted) setLoading(false)
    }
  }

  const handleSelect = async (s: PlaceSuggestion) => {
    setResolvingId(s.id)
    setNotice('')
    try {
      const point = await resolveSuggestionPoint(s)
      if (point) {
        onPickAnchor(point)
        setSuggestions([])
        setManualTriggered(false)
      } else setNotice(NO_POINT)
    } catch {
      setNotice(NO_POINT)
    } finally {
      setResolvingId(null)
    }
  }

  if (localMatchCount > 0 && !manualTriggered && suggestions.length === 0) {
    return (
      <div className={`address-suggest address-suggest--${variant}`}>
        <button type="button" className="address-suggest__trigger" onClick={triggerManualSearch}>
          <Search size={13} strokeWidth={2.3} aria-hidden="true" />
          <span>{tr("Tìm khu vực “")}{trimmed}{tr("” trên bản đồ")}</span>
        </button>
      </div>
    )
  }

  if (!loading && suggestions.length === 0 && !notice) return null

  return (
    <div
      className={`address-suggest address-suggest--${variant}`}
      role="group"
      aria-label={tr("Gợi ý địa điểm trên bản đồ")}
    >
      {loading && (
        <div className="address-suggest__loading" role="status">
          <Loader2 size={14} className="spin" aria-hidden="true" />
          <span>{tr("Đang tìm địa điểm “")}{trimmed}”…</span>
        </div>
      )}
      {!loading && notice && <p className="address-suggest__notice" role="status">{tr(notice)}</p>}
      {suggestions.map((item) => (
        <button
          key={`${item.provider}-${item.id}`}
          type="button"
          className="address-suggest__item"
          disabled={resolvingId === item.id}
          onClick={() => handleSelect(item)}
        >
          <MapPin size={14} strokeWidth={2.3} aria-hidden="true" />
          <div className="address-suggest__text">
            <strong>{item.title}</strong>
            {item.subtitle && <span>{item.subtitle}</span>}
          </div>
          <span className="address-suggest__provider">
            {resolvingId === item.id ? '…' : item.provider === 'goong' ? 'Goong' : 'VietMap'}
          </span>
        </button>
      ))}
    </div>
  )
}

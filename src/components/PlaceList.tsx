import { tr } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import type { Place, UserLocation } from '../types'
import { haversineKm } from '../utils/distance'
import { EnergySource } from './EnergySource'
import { PlaceCard } from './PlaceCard'

const PAGE_SIZE = 60

interface PlaceListProps {
  places: Place[]
  userLocation: UserLocation | null
  selectedId: string | null
  loading?: boolean
  onSelect: (id: string) => void
  emptyMessage?: string
  emptyActionLabel?: string
  onEmptyAction?: () => void
}

export function PlaceList({
  places,
  userLocation,
  selectedId,
  loading = false,
  onSelect,
  emptyMessage,
  emptyActionLabel,
  onEmptyAction
}: PlaceListProps) {
  const listRef = useRef<HTMLDivElement>(null)
  const [limit, setLimit] = useState(PAGE_SIZE)

  useEffect(() => {
    setLimit(PAGE_SIZE)
  }, [places])

  useEffect(() => {
    if (selectedId === null) return
    listRef.current
      ?.querySelector(`[data-place-id="${selectedId}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [selectedId, places, limit])

  if (loading) {
    return (
      <div className="station-list station-list--empty" aria-busy="true">
        <p>{tr("Đang tải danh sách địa điểm…")}</p>
      </div>
    )
  }

  if (places.length === 0) {
    return (
      <div className="station-list station-list--empty">
        <p>{tr(emptyMessage ?? 'Không tìm thấy địa điểm nào phù hợp.')}</p>
        {!emptyActionLabel && <p>{tr("Thử đổi từ khóa hoặc bộ lọc.")}</p>}
        {emptyActionLabel && onEmptyAction && (
          <button type="button" className="station-list__action" onClick={onEmptyAction}>
            {tr(emptyActionLabel)}
          </button>
        )}
      </div>
    )
  }

  // Mục đang mở nằm sâu trong danh sách thì đưa lên đầu. Đừng nới danh sách tới chỗ nó:
  // link chia sẻ tới trạm thứ 20.000 từng vẽ hơn một triệu phần tử và làm sập trang.
  const at = selectedId === null ? -1 : places.findIndex((p) => p.id === selectedId)
  const page = places.slice(0, limit)
  const visible = at >= limit ? [places[at], ...page] : page
  const remaining = places.length - visible.length

  return (
    <div className="station-list" ref={listRef}>
      <EnergySource kind={visible[0]?.kind} />
      {visible.map((place) => (
        <div key={place.id} data-place-id={place.id}>
          <PlaceCard
            place={place}
            distanceKm={userLocation ? haversineKm(userLocation, place) : undefined}
            selected={place.id === selectedId}
            onClick={() => onSelect(place.id)}
          />
        </div>
      ))}
      {remaining > 0 && (
        <button
          type="button"
          className="station-list__more"
          onClick={() => setLimit((n) => n + PAGE_SIZE)}
        >
          {tr("Xem thêm")} {Math.min(remaining, PAGE_SIZE)} {tr("địa điểm (còn")} {remaining})
        </button>
      )}
    </div>
  )
}

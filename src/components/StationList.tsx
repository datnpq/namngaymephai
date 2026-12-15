import { useEffect, useRef, useState } from 'react'
import type { Station, UserLocation } from '../types'
import { haversineKm } from '../utils/distance'
import { StationCard } from './StationCard'

const PAGE_SIZE = 80

interface StationListProps {
  stations: Station[]
  saved: Set<string>
  onToggleSaved: (id: string) => void
  userLocation: UserLocation | null
  selectedId: string | null
  loading?: boolean
  onSelect: (id: string) => void
  emptyMessage?: string
  emptyActionLabel?: string
  onEmptyAction?: () => void
}

export function StationList({
  stations,
  saved,
  onToggleSaved,
  userLocation,
  selectedId,
  loading = false,
  onSelect,
  emptyMessage,
  emptyActionLabel,
  onEmptyAction
}: StationListProps) {
  const listRef = useRef<HTMLDivElement>(null)
  const [limit, setLimit] = useState(PAGE_SIZE)

  useEffect(() => {
    setLimit(PAGE_SIZE)
  }, [stations])

  useEffect(() => {
    if (selectedId === null) return
    const idx = stations.findIndex((s) => s.id === selectedId)
    if (idx >= limit) {
      setLimit(idx + PAGE_SIZE)
    }
    listRef.current
      ?.querySelector(`[data-station-id="${selectedId}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [selectedId, stations, limit])

  if (loading) {
    return (
      <div className="station-list station-list--empty" aria-busy="true">
        <p>Đang tải dữ liệu trạm sạc…</p>
      </div>
    )
  }

  if (stations.length === 0) {
    return (
      <div className="station-list station-list--empty">
        <p>{emptyMessage ?? 'Không tìm thấy trạm nào phù hợp.'}</p>

        {emptyActionLabel && onEmptyAction && (
          <button type="button" className="station-list__action" onClick={onEmptyAction}>
            {emptyActionLabel}
          </button>
        )}
      </div>
    )
  }

  const visible = stations.slice(0, limit)
  const remaining = stations.length - visible.length

  return (
    <div className="station-list" ref={listRef}>
      {visible.map((station) => (
        <div key={station.id} data-station-id={station.id}>
          <StationCard
            station={station}
            saved={saved.has(station.id)}
            onToggleSaved={() => onToggleSaved(station.id)}
            distanceKm={userLocation ? haversineKm(userLocation, station) : undefined}
            selected={station.id === selectedId}
            onClick={() => onSelect(station.id)}
          />
        </div>
      ))}
      {remaining > 0 && (
        <button
          type="button"
          className="station-list__more"
          onClick={() => setLimit((n) => n + PAGE_SIZE)}
        >
          Xem thêm {Math.min(remaining, PAGE_SIZE)} trạm (còn {remaining})
        </button>
      )}
    </div>
  )
}

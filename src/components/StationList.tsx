import { useEffect, useRef } from 'react'
import type { Station, UserLocation } from '../types'
import { haversineKm } from '../utils/distance'
import { StationCard } from './StationCard'

interface StationListProps {
  stations: Station[]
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
  userLocation,
  selectedId,
  loading = false,
  onSelect,
  emptyMessage,
  emptyActionLabel,
  onEmptyAction
}: StationListProps) {
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (selectedId === null) return
    listRef.current
      ?.querySelector(`[data-station-id="${selectedId}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [selectedId])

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
        <p>Thử đổi từ khóa hoặc bộ lọc.</p>
        {emptyActionLabel && onEmptyAction && (
          <button type="button" className="station-list__action" onClick={onEmptyAction}>
            {emptyActionLabel}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="station-list" ref={listRef}>
      {stations.map((station) => (
        <div key={station.id} data-station-id={station.id}>
          <StationCard
            station={station}
            distanceKm={userLocation ? haversineKm(userLocation, station) : undefined}
            selected={station.id === selectedId}
            onClick={() => onSelect(station.id)}
          />
        </div>
      ))}
    </div>
  )
}

import { useEffect, useRef } from 'react'
import type { Station, UserLocation } from '../types'
import { haversineKm } from '../utils/distance'
import { StationCard } from './StationCard'

interface StationListProps {
  stations: Station[]
  userLocation: UserLocation | null
  selectedId: string | null
  onSelect: (id: string) => void
  emptyMessage?: string
}

export function StationList({
  stations,
  userLocation,
  selectedId,
  onSelect,
  emptyMessage
}: StationListProps) {
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (selectedId === null) return
    listRef.current
      ?.querySelector(`[data-station-id="${selectedId}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [selectedId])

  if (stations.length === 0) {
    return (
      <div className="station-list station-list--empty">
        <p>{emptyMessage ?? 'Không tìm thấy trạm nào phù hợp.'}</p>
        <p>Thử đổi từ khóa hoặc bộ lọc.</p>
      </div>
    )
  }

  return (
    <div className="station-list" ref={listRef}>
      {stations.map((station) => (
        <div key={station.id} data-station-id={station.id}>
          <StationCard
            station={station}
            distanceKm={
              userLocation ? haversineKm(userLocation, station) : undefined
            }
            selected={station.id === selectedId}
            onClick={() => onSelect(station.id)}
          />
        </div>
      ))}
    </div>
  )
}

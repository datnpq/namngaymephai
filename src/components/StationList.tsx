import { tr } from '../i18n'
import { Fragment, useEffect, useRef, useState } from 'react'
import { MapPinPlus } from 'lucide-react'
import type { Station, UserLocation } from '../types'
import { haversineKm } from '../utils/distance'
import { StationCard } from './StationCard'

const PAGE_SIZE = 80
// Lời mời báo trạm mới nằm sau vài trạm đầu: dễ thấy mà không đẩy kết quả gần nhất xuống.
const INVITE_AFTER = 3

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
  /** Mở form báo trạm mới; không truyền thì không hiện lời mời. */
  onAddStation?: (entry: 'list' | 'empty') => void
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
  onEmptyAction,
  onAddStation
}: StationListProps) {
  const listRef = useRef<HTMLDivElement>(null)
  const [limit, setLimit] = useState(PAGE_SIZE)

  useEffect(() => {
    setLimit(PAGE_SIZE)
  }, [stations])

  useEffect(() => {
    if (selectedId === null) return
    listRef.current
      ?.querySelector(`[data-station-id="${selectedId}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [selectedId, stations, limit])

  if (loading) {
    return (
      <div className="station-list station-list--empty" aria-busy="true">
        <p>{tr("Đang tải dữ liệu trạm sạc…")}</p>
      </div>
    )
  }

  if (stations.length === 0) {
    return (
      <div className="station-list station-list--empty">
        <p>{tr(emptyMessage ?? 'Không tìm thấy trạm nào phù hợp.')}</p>

        {emptyActionLabel && onEmptyAction && (
          <button type="button" className="station-list__action" onClick={onEmptyAction}>
            {tr(emptyActionLabel)}
          </button>
        )}
        {onAddStation && (
          <button type="button" className="station-list__action" onClick={() => onAddStation('empty')}>
            {tr("Biết trạm chưa có trên bản đồ? Báo trạm mới")}
          </button>
        )}
      </div>
    )
  }

  // Mục đang mở nằm sâu trong danh sách thì đưa lên đầu. Đừng nới danh sách tới chỗ nó:
  // link chia sẻ tới trạm thứ 20.000 từng vẽ hơn một triệu phần tử và làm sập trang.
  const at = selectedId === null ? -1 : stations.findIndex((s) => s.id === selectedId)
  const page = stations.slice(0, limit)
  const visible = at >= limit ? [stations[at], ...page] : page
  const remaining = stations.length - visible.length

  return (
    <div className="station-list" ref={listRef}>
      {visible.map((station, i) => (
        <Fragment key={station.id}>
          <div data-station-id={station.id}>
            <StationCard
              station={station}
              saved={saved.has(station.id)}
              onToggleSaved={() => onToggleSaved(station.id)}
              distanceKm={userLocation ? haversineKm(userLocation, station) : undefined}
              selected={station.id === selectedId}
              onClick={() => onSelect(station.id)}
            />
          </div>
          {onAddStation && i === Math.min(INVITE_AFTER, visible.length) - 1 && (
            <button type="button" className="station-list__invite" onClick={() => onAddStation('list')}>
              <MapPinPlus size={18} strokeWidth={2.2} aria-hidden="true" />
              <span>{tr("Không thấy trạm bạn biết?")} <b>{tr("Báo trạm mới")}</b></span>
            </button>
          )}
        </Fragment>
      ))}
      {remaining > 0 && (
        <button
          type="button"
          className="station-list__more"
          onClick={() => setLimit((n) => n + PAGE_SIZE)}
        >
          {tr("Xem thêm")} {Math.min(remaining, PAGE_SIZE)} {tr("trạm (còn")} {remaining})
        </button>
      )}
    </div>
  )
}

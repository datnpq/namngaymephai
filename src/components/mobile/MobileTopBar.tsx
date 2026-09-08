import { ChevronDown, LocateFixed, RotateCcw, Search } from 'lucide-react'
import type { ReactNode } from 'react'
import type { StationFilter } from '../../types'

interface MobileTopBarProps {
  filter: StationFilter
  brands: string[]
  onChange: (filter: StationFilter) => void
  onNearMe: () => void
  locating: boolean
  nearMeActive: boolean
}

const DEFAULT_FILTER: StationFilter = { query: '', status: 'all', type: 'all', brand: 'all' }

/** Chip bọc <select> gốc: label hiển thị giá trị, tap mở picker native của hệ điều hành */
function ChipSelect({
  label,
  active,
  value,
  onChange,
  ariaLabel,
  children
}: {
  label: string
  active: boolean
  value: string
  onChange: (value: string) => void
  ariaLabel: string
  children: ReactNode
}) {
  return (
    <label className={`m-chip ${active ? 'm-chip--active' : ''}`}>
      <span>{label}</span>
      <ChevronDown size={13} strokeWidth={2.4} aria-hidden="true" />
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel}>
        {children}
      </select>
    </label>
  )
}

export function MobileTopBar({
  filter,
  brands,
  onChange,
  onNearMe,
  locating,
  nearMeActive
}: MobileTopBarProps) {
  const isDefault =
    filter.query === '' && filter.status === 'all' && filter.type === 'all' && filter.brand === 'all'

  return (
    <div className="m-topbar">
      <div className="m-search">
        <Search size={17} strokeWidth={2.2} aria-hidden="true" />
        <input
          type="search"
          placeholder="Tìm trạm sạc…"
          value={filter.query}
          onChange={(e) => onChange({ ...filter, query: e.target.value })}
          aria-label="Tìm trạm sạc"
        />
      </div>
      <div className="m-chips">
        <button
          type="button"
          className={`m-chip m-chip--btn ${nearMeActive ? 'm-chip--primary' : ''}`}
          onClick={onNearMe}
          disabled={locating}
        >
          <LocateFixed size={13} strokeWidth={2.4} aria-hidden="true" />
          <span>{locating ? 'Đang định vị…' : 'Gần tôi'}</span>
        </button>
        <ChipSelect
          label={filter.brand === 'all' ? 'Hãng' : filter.brand}
          active={filter.brand !== 'all'}
          value={filter.brand}
          onChange={(v) => onChange({ ...filter, brand: v })}
          ariaLabel="Lọc theo hãng"
        >
          <option value="all">Mọi hãng</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </ChipSelect>
        <ChipSelect
          label={filter.status === 'all' ? 'Trạng thái' : filter.status}
          active={filter.status !== 'all'}
          value={filter.status}
          onChange={(v) => onChange({ ...filter, status: v as StationFilter['status'] })}
          ariaLabel="Lọc theo trạng thái"
        >
          <option value="all">Mọi trạng thái</option>
          <option value="Đang hoạt động">Đang hoạt động</option>
          <option value="Tạm dừng">Tạm dừng</option>
        </ChipSelect>
        <ChipSelect
          label={filter.type === 'all' ? 'Loại' : filter.type}
          active={filter.type !== 'all'}
          value={filter.type}
          onChange={(v) => onChange({ ...filter, type: v as StationFilter['type'] })}
          ariaLabel="Lọc theo loại trạm"
        >
          <option value="all">Mọi loại</option>
          <option value="Công cộng">Công cộng</option>
          <option value="Cá nhân">Cá nhân</option>
        </ChipSelect>
        {!isDefault && (
          <button type="button" className="m-chip m-chip--btn" onClick={() => onChange(DEFAULT_FILTER)}>
            <RotateCcw size={13} strokeWidth={2.4} aria-hidden="true" />
            <span>Đặt lại</span>
          </button>
        )}
      </div>
    </div>
  )
}

import { ChevronDown, LocateFixed, RotateCcw, Search } from 'lucide-react'
import type { ReactNode } from 'react'
import type { StationFilter } from '../types'

export const RADIUS_OPTIONS = [5, 15, 50] as const

interface FilterBarProps {
  filter: StationFilter
  brands: string[]
  onChange: (filter: StationFilter) => void
  onNearMe: () => void
  onReset: () => void
  locating: boolean
  nearMeActive: boolean
  nearMeRadiusKm: number
  onRadiusChange: (km: number) => void
}

function Select({
  value,
  onChange,
  ariaLabel,
  className = 'select',
  children
}: {
  value: string
  onChange: (value: string) => void
  ariaLabel: string
  className?: string
  children: ReactNode
}) {
  return (
    <label className={className}>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel}>
        {children}
      </select>
      <ChevronDown className="select__chevron" size={15} strokeWidth={2.2} aria-hidden="true" />
    </label>
  )
}

export function FilterBar({
  filter,
  brands,
  onChange,
  onNearMe,
  onReset,
  locating,
  nearMeActive,
  nearMeRadiusKm,
  onRadiusChange
}: FilterBarProps) {
  const isDefault =
    filter.query === '' &&
    filter.status === 'all' &&
    filter.type === 'all' &&
    filter.brand === 'all' &&
    !nearMeActive

  return (
    <div className="filter-bar">
      <div className="search-field">
        <Search className="search-field__icon" size={16} strokeWidth={2.2} aria-hidden="true" />
        <input
          type="search"
          className="search-field__input"
          placeholder="Tìm theo tên hoặc địa chỉ…"
          value={filter.query}
          onChange={(e) => onChange({ ...filter, query: e.target.value })}
          aria-label="Tìm trạm sạc"
        />
      </div>
      <div className="filter-bar__row">
        <Select
          value={filter.brand}
          onChange={(v) => onChange({ ...filter, brand: v })}
          ariaLabel="Lọc theo hãng"
        >
          <option value="all">Mọi hãng</option>
          {brands.map((brand) => (
            <option key={brand} value={brand}>
              {brand}
            </option>
          ))}
        </Select>
        <Select
          value={filter.status}
          onChange={(v) => onChange({ ...filter, status: v as StationFilter['status'] })}
          ariaLabel="Lọc theo trạng thái"
        >
          <option value="all">Trạng thái</option>
          <option value="Đang hoạt động">Đang hoạt động</option>
          <option value="Tạm dừng">Tạm dừng</option>
        </Select>
        <Select
          value={filter.type}
          onChange={(v) => onChange({ ...filter, type: v as StationFilter['type'] })}
          ariaLabel="Lọc theo loại trạm"
        >
          <option value="all">Loại trạm</option>
          <option value="Công cộng">Công cộng</option>
          <option value="Cá nhân">Cá nhân</option>
        </Select>
      </div>
      <div className="filter-bar__row">
        <button
          type="button"
          className={`btn btn--near-me ${nearMeActive ? 'btn--active' : ''}`}
          onClick={onNearMe}
          disabled={locating}
        >
          <LocateFixed size={15} strokeWidth={2.2} aria-hidden="true" />
          {locating ? 'Đang định vị…' : 'Gần tôi'}
        </button>
        {nearMeActive && (
          <Select
            className="select select--compact"
            value={String(nearMeRadiusKm)}
            onChange={(v) => onRadiusChange(Number(v))}
            ariaLabel="Bán kính gần tôi"
          >
            {RADIUS_OPTIONS.map((km) => (
              <option key={km} value={km}>
                {km} km
              </option>
            ))}
          </Select>
        )}
        <button
          type="button"
          className="btn btn--reset"
          onClick={onReset}
          disabled={isDefault}
        >
          <RotateCcw size={14} strokeWidth={2.2} aria-hidden="true" />
          Đặt lại
        </button>
      </div>
    </div>
  )
}

import { NetworkFilters } from './NetworkFilters'
import {
  Heart,
  CheckCircle2,
  ChevronDown,
  LocateFixed,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X
} from 'lucide-react'
import { useState, type ReactNode, type RefObject } from 'react'
import type { ChargeFilter, SortMode, StationFilter } from '../types'
import { COUNTRY_LABELS } from '../utils/countries'
import type { AnchorPoint } from '../utils/navigation'
import { AddressSuggest } from './AddressSuggest'

export { COUNTRY_LABELS }
export const RADIUS_OPTIONS = [5, 15, 50] as const

export const CHARGE_FILTER_OPTIONS: { value: ChargeFilter; label: string; shortLabel: string }[] = [
  { value: 'all', label: 'Mọi loại sạc', shortLabel: 'Loại sạc' },
  { value: 'dc', label: 'Dòng một chiều DC', shortLabel: 'DC' },
  { value: 'dc60', label: 'Công suất ≥ 60 kW', shortLabel: '≥ 60 kW' },
  { value: 'dc120', label: 'Công suất ≥ 120 kW', shortLabel: '≥ 120 kW' },
  { value: 'ac', label: 'Dòng xoay chiều AC', shortLabel: 'AC' },
  { value: 'unknown', label: 'Chưa rõ AC/DC', shortLabel: 'Chưa rõ AC/DC' }
]

export const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: 'auto', label: 'Mặc định / Gần nhất' },
  { value: 'power', label: 'Công suất cao nhất' },
  { value: 'available', label: 'Nhiều trụ từng báo trống' }
]

interface FilterBarProps {
  filter: StationFilter
  countries: string[]
  brands: string[]
  venueBrands: string[]
  brandCounts: Record<string, number>
  provinces: string[]
  localMatchCount: number
  searchFocus?: { lat: number; lng: number } | null
  anchorPoint?: AnchorPoint | null
  searchInputRef?: RefObject<HTMLInputElement | null>
  onChange: (filter: StationFilter) => void
  onPickAnchor: (anchor: AnchorPoint) => void
  onClearAnchor: () => void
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
  countries,
  brands,
  venueBrands,
  brandCounts,
  provinces,
  localMatchCount,
  searchFocus,
  anchorPoint,
  searchInputRef,
  onChange,
  onPickAnchor,
  onClearAnchor,
  onNearMe,
  onReset,
  locating,
  nearMeActive,
  nearMeRadiusKm,
  onRadiusChange
}: FilterBarProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false)

  const advancedCount =
    Number(filter.venueBrand !== 'all') + Number(filter.vetcPartner) +
    (filter.country !== 'all' ? 1 : 0) +
    (filter.status !== 'all' ? 1 : 0) +
    (filter.type !== 'all' ? 1 : 0) +
    (filter.sort !== 'auto' ? 1 : 0)

  const isDefault =
    filter.query === '' &&
    filter.country === 'all' &&
    filter.status === 'all' &&
    filter.type === 'all' &&
    filter.vehicle === 'all' &&
    filter.brand === 'all' && filter.venueBrand === 'all' && !filter.vetcPartner &&
    filter.province === 'all' &&
    filter.charge === 'all' &&
    !filter.onlySaved &&
    !filter.onlyAvailable &&
    filter.sort === 'auto' &&
    !nearMeActive &&
    !anchorPoint

  return (
    <div className="filter-bar">
      <div className="search-field">
        <Search className="search-field__icon" size={16} strokeWidth={2.2} aria-hidden="true" />
        <input
          ref={searchInputRef}
          type="text"
          className="search-field__input"
          placeholder="Tìm tên trạm, địa chỉ, tỉnh, mã trạm, hãng… (/)"
          value={filter.query}
          onChange={(e) => onChange({ ...filter, query: e.target.value })}
          aria-label="Tìm trạm sạc"
        />
        {filter.query && (
          <button
            type="button"
            className="search-field__clear"
            onClick={() => onChange({ ...filter, query: '' })}
            aria-label="Xóa từ khóa tìm kiếm"
          >
            <X size={14} strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}
      </div>

      <AddressSuggest
        query={filter.query}
        localMatchCount={localMatchCount}
        focus={searchFocus}
        onPickAnchor={onPickAnchor}
      />

      {anchorPoint && (
        <div className="anchor-pill">
          <MapPin size={13} strokeWidth={2.3} aria-hidden="true" />
          <span>Quanh: {anchorPoint.label}</span>
          <button
            type="button"
            onClick={onClearAnchor}
            aria-label="Bỏ khu vực đã chọn"
            title="Bỏ khu vực đã chọn"
          >
            <X size={12} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="filter-bar__row">
        <Select
          value={filter.brand}
          onChange={(v) => onChange({ ...filter, brand: v })}
          ariaLabel="Lọc theo hãng"
        >
          <option value="all">Tất cả mạng sạc</option>
          {brands.map((brand) => (
            <option key={brand} value={brand}>
              {brand} ({(brandCounts[brand] ?? 0).toLocaleString('vi-VN')})
            </option>
          ))}
        </Select>
        <Select
          value={filter.vehicle}
          onChange={(v) => onChange({ ...filter, vehicle: v as StationFilter['vehicle'] })}
          ariaLabel="Lọc theo loại xe"
        >
          <option value="all">Mọi loại xe</option>
          <option value="car">Ô tô điện</option>
          <option value="bike">Xe máy điện</option>
          <option value="unknown">Chưa rõ loại xe</option>
        </Select>
      </div>

      <div className="filter-bar__row">
        <Select
          value={filter.province}
          onChange={(v) => onChange({ ...filter, province: v })}
          ariaLabel="Lọc theo tỉnh thành"
        >
          <option value="all">Mọi tỉnh / TP</option>
          {provinces.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </Select>
        <Select
          value={filter.charge}
          onChange={(v) => onChange({ ...filter, charge: v as ChargeFilter })}
          ariaLabel="Lọc theo loại sạc và công suất"
        >
          {CHARGE_FILTER_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.shortLabel}
            </option>
          ))}
        </Select>
      </div>

      {advancedOpen && (
        <>
          <NetworkFilters filter={filter} venueBrands={venueBrands} onChange={onChange} />
          <div className="filter-bar__row">
            {countries.length > 1 && (
              <Select
                value={filter.country}
                onChange={(v) => onChange({ ...filter, country: v, province: 'all' })}
                ariaLabel="Lọc theo quốc gia"
              >
                <option value="all">Mọi quốc gia</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {COUNTRY_LABELS[c] ?? c}
                  </option>
                ))}
              </Select>
            )}
            <Select
              value={filter.sort}
              onChange={(v) => onChange({ ...filter, sort: v as SortMode })}
              ariaLabel="Sắp xếp danh sách"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="filter-bar__row">
            <Select
              value={filter.status}
              onChange={(v) => onChange({ ...filter, status: v as StationFilter['status'] })}
              ariaLabel="Lọc theo trạng thái"
            >
              <option value="all">Mọi trạng thái</option>
              <option value="Đang hoạt động">Đang hoạt động</option>
              <option value="Tạm dừng">Tạm dừng</option>
              <option value="Chưa rõ">Chưa rõ</option>
            </Select>
            <Select
              value={filter.type}
              onChange={(v) => onChange({ ...filter, type: v as StationFilter['type'] })}
              ariaLabel="Lọc theo loại trạm"
            >
              <option value="all">Mọi loại trạm</option>
              <option value="Công cộng">Công cộng</option>
              <option value="Cá nhân">Cá nhân</option>
              <option value="Chưa rõ">Chưa rõ</option>
            </Select>
          </div>
        </>
      )}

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
          className={`toggle-pill toggle-pill--inline ${filter.onlySaved ? 'toggle-pill--active' : ''}`}
          aria-pressed={filter.onlySaved}
          onClick={() => onChange({ ...filter, onlySaved: !filter.onlySaved })}
          aria-label="Trạm đã lưu"
          title="Trạm đã lưu"
        >
          <Heart size={16} fill={filter.onlySaved ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          className={`toggle-pill toggle-pill--inline ${filter.onlyAvailable ? 'toggle-pill--active' : ''}`}
          aria-pressed={filter.onlyAvailable}
          onClick={() => onChange({ ...filter, onlyAvailable: !filter.onlyAvailable })}
        >
          <CheckCircle2 size={13} strokeWidth={2.3} aria-hidden="true" />
          Từng báo trống
        </button>
        <button
          type="button"
          className={`toggle-pill toggle-pill--inline ${advancedOpen || advancedCount > 0 ? 'toggle-pill--active' : ''}`}
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((v) => !v)}
          title="Lọc nâng cao theo trạng thái, sắp xếp"
        >
          <SlidersHorizontal size={13} strokeWidth={2.3} aria-hidden="true" />
          <span>Lọc{advancedCount > 0 ? ` (${advancedCount})` : ''}</span>
        </button>
        {!isDefault && (
          <button
            type="button"
            className="btn btn--reset btn--compact"
            onClick={onReset}
            title="Đặt lại bộ lọc"
            aria-label="Đặt lại bộ lọc"
          >
            <RotateCcw size={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}

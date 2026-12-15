import { ChevronDown, Clock, LocateFixed, MapPin, RotateCcw, Search, X, Zap } from 'lucide-react'
import type { ReactNode, RefObject } from 'react'
import type { PlaceFilter } from '../types'
import type { AnchorPoint } from '../utils/navigation'
import { AddressSuggest } from './AddressSuggest'
import { COUNTRY_LABELS, RADIUS_OPTIONS } from './FilterBar'

interface PlaceFilterBarProps {
  kind: 'cafes' | 'food'
  filter: PlaceFilter
  countries: string[]
  provinces: string[]
  tags: string[]
  localMatchCount: number
  searchFocus?: { lat: number; lng: number } | null
  anchorPoint?: AnchorPoint | null
  searchInputRef?: RefObject<HTMLInputElement | null>
  onChange: (filter: PlaceFilter) => void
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

export function PlaceFilterBar({
  kind,
  filter,
  countries,
  provinces,
  tags,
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
}: PlaceFilterBarProps) {
  const isDefault =
    filter.query === '' &&
    filter.country === 'all' &&
    filter.province === 'all' &&
    filter.tag === 'all' &&
    !filter.nearStationOnly &&
    !filter.hasHoursOnly &&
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
          placeholder={
            kind === 'cafes'
              ? 'Tìm tên quán cafe, đường, quận, chuỗi… (/)'
              : 'Tìm quán ăn, món ăn, đường, quận… (/)'
          }
          value={filter.query}
          onChange={(e) => onChange({ ...filter, query: e.target.value })}
          aria-label="Tìm quán"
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

      {tags.length > 0 && (
        <div className="brand-pills" role="group" aria-label="Phong cách và loại quán">
          <button
            type="button"
            className={`brand-pill ${filter.tag === 'all' ? 'brand-pill--active' : ''}`}
            aria-pressed={filter.tag === 'all'}
            onClick={() => onChange({ ...filter, tag: 'all' })}
          >
            Tất cả
          </button>
          {tags.map((tag) => {
            const active = filter.tag === tag
            return (
              <button
                key={tag}
                type="button"
                className={`brand-pill ${active ? 'brand-pill--active' : ''}`}
                aria-pressed={active}
                onClick={() => onChange({ ...filter, tag: active ? 'all' : tag })}
              >
                {tag}
              </button>
            )
          })}
        </div>
      )}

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
      </div>

      <div className="filter-bar__row">
        <button
          type="button"
          className={`toggle-pill toggle-pill--inline ${filter.nearStationOnly ? 'toggle-pill--active' : ''}`}
          aria-pressed={filter.nearStationOnly}
          onClick={() => onChange({ ...filter, nearStationOnly: !filter.nearStationOnly })}
          title="Chỉ hiển thị quán trong bán kính 800m quanh trạm sạc"
        >
          <Zap size={13} strokeWidth={2.3} aria-hidden="true" />
          Gần trạm sạc
        </button>
        <button
          type="button"
          className={`toggle-pill toggle-pill--inline ${filter.hasHoursOnly ? 'toggle-pill--active' : ''}`}
          aria-pressed={filter.hasHoursOnly}
          onClick={() => onChange({ ...filter, hasHoursOnly: !filter.hasHoursOnly })}
        >
          <Clock size={13} strokeWidth={2.3} aria-hidden="true" />
          Có giờ mở
        </button>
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
        {!isDefault && (
          <button
            type="button"
            className="btn btn--reset btn--compact"
            onClick={onReset}
            title="Đặt lại bộ lọc"
            aria-label="Đặt lại bộ lọc"
          >
            <RotateCcw size={14} strokeWidth={2.2} aria-hidden="true" />
            Đặt lại
          </button>
        )}
      </div>
    </div>
  )
}

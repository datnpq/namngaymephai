import { tr } from '../i18n'
import { Networks, Vehicles } from './Picker'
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
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={tr(ariaLabel)}>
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
    (filter.type !== 'all' ? 1 : 0) +
    (filter.sort !== 'auto' ? 1 : 0)

  const isDefault =
    filter.query === '' &&
    filter.country === 'all' &&
    filter.type === 'all' &&
    filter.vehicle === 'all' &&
    filter.brand === 'all' && filter.venueBrand === 'all' && !filter.vetcPartner &&
    filter.province === 'all' &&
    filter.charge === 'all' &&
    !filter.onlySaved &&
    !filter.onlyWithPower &&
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
          placeholder={tr("Tìm tên trạm, địa chỉ, tỉnh, mã trạm, hãng… (/)")}
          value={filter.query}
          onChange={(e) => onChange({ ...filter, query: e.target.value })}
          aria-label={tr("Tìm trạm sạc")}
        />
        {filter.query && (
          <button
            type="button"
            className="search-field__clear"
            onClick={() => onChange({ ...filter, query: '' })}
            aria-label={tr("Xóa từ khóa tìm kiếm")}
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
          <span>{tr('Quanh:')} {anchorPoint.label}</span>
          <button
            type="button"
            onClick={onClearAnchor}
            aria-label={tr("Bỏ khu vực đã chọn")}
            title={tr("Bỏ khu vực đã chọn")}
          >
            <X size={12} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="filter-bar__row">
        <Networks value={filter.brand} brands={brands} counts={brandCounts}
          onChange={brand => onChange({ ...filter, brand })} />
        <Vehicles value={filter.vehicle} onChange={vehicle => onChange({ ...filter, vehicle })} />
      </div>

      <div className="filter-bar__row">
        <Select
          value={filter.province}
          onChange={(v) => onChange({ ...filter, province: v })}
          ariaLabel="Lọc theo tỉnh thành"
        >
          <option value="all">{tr("Mọi tỉnh / TP")}</option>
          {provinces.map((p) => (
            <option key={p} value={p}>
              {tr(p)}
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
              {tr(opt.shortLabel)}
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
                <option value="all">{tr("Mọi quốc gia")}</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {tr(COUNTRY_LABELS[c] ?? c)}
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
                  {tr(opt.label)}
                </option>
              ))}
            </Select>
          </div>

          <div className="filter-bar__row">
            <Select
              value={filter.type}
              onChange={(v) => onChange({ ...filter, type: v as StationFilter['type'] })}
              ariaLabel="Lọc theo loại trạm"
            >
              <option value="all">{tr("Mọi loại trạm")}</option>
              <option value="Công cộng">{tr("Công cộng")}</option>
              <option value="Cá nhân">{tr("Cá nhân")}</option>
              <option value="Chưa rõ">{tr("Chưa rõ")}</option>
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
          {tr(locating ? 'Đang định vị…' : 'Gần tôi')}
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
          aria-label={tr("Trạm đã lưu")}
          title={tr("Trạm đã lưu")}
        >
          <Heart size={16} fill={filter.onlySaved ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          className={`toggle-pill toggle-pill--inline ${filter.onlyWithPower ? 'toggle-pill--active' : ''}`}
          aria-pressed={filter.onlyWithPower}
          onClick={() => onChange({ ...filter, onlyWithPower: !filter.onlyWithPower })}
        >
          <CheckCircle2 size={13} strokeWidth={2.3} aria-hidden="true" />
          {tr("Có công suất")}
        </button>
        <button
          type="button"
          className={`toggle-pill toggle-pill--inline ${advancedOpen || advancedCount > 0 ? 'toggle-pill--active' : ''}`}
          aria-expanded={advancedOpen}
          onClick={(event) => {
            const button = event.currentTarget
            setAdvancedOpen((v) => !v)
            if (!advancedOpen) requestAnimationFrame(() => button.scrollIntoView({ block: 'nearest' }))
          }}
          title={tr("Lọc loại trạm, hãng xe và sắp xếp")}
        >
          <SlidersHorizontal size={13} strokeWidth={2.3} aria-hidden="true" />
          <span>{tr("Lọc")}{advancedCount > 0 ? ` (${advancedCount})` : ''}</span>
        </button>
        {!isDefault && (
          <button
            type="button"
            className="btn btn--reset btn--compact"
            onClick={onReset}
            title={tr("Đặt lại bộ lọc")}
            aria-label={tr("Đặt lại bộ lọc")}
          >
            <RotateCcw size={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}

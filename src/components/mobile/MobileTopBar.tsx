import { Route } from 'lucide-react'
import { NetworkFilters } from '../NetworkFilters'
import {
  CheckCircle2,
  Heart,
  SlidersHorizontal,
  ChevronDown,
  Clock,
  Coffee,
  LocateFixed,
  MapPin,
  RotateCcw,
  Search,
  Utensils,
  X,
  Zap
} from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import type { AppMode, ChargeFilter, PlaceFilter, SortMode, StationFilter } from '../../types'
import { getBrandMeta } from '../../utils/brands'
import type { AnchorPoint } from '../../utils/navigation'
import { AddressSuggest } from '../AddressSuggest'
import { CHARGE_FILTER_OPTIONS, COUNTRY_LABELS, RADIUS_OPTIONS, SORT_OPTIONS } from '../FilterBar'

interface MobileTopBarProps {
  onTrip: () => void
  themeButton: ReactNode
  mode: AppMode
  onModeChange: (mode: AppMode) => void
  stationFilter: StationFilter
  placeFilter: PlaceFilter
  countries: string[]
  brands: string[]
  venueBrands: string[]
  provinces: string[]
  placeTags: string[]
  localMatchCount: number
  searchFocus?: { lat: number; lng: number } | null
  anchorPoint?: AnchorPoint | null
  onStationFilterChange: (filter: StationFilter) => void
  onPlaceFilterChange: (filter: PlaceFilter) => void
  onPickAnchor: (anchor: AnchorPoint) => void
  onClearAnchor: () => void
  onNearMe: () => void
  onReset: () => void
  locating: boolean
  nearMeActive: boolean
  nearMeRadiusKm: number
  onRadiusChange: (km: number) => void
}

/** Chip bọc <select> gốc: label hiển thị giá trị, tap mở picker native của hệ điều hành */
function ChipSelect({
  label,
  active,
  value,
  onChange,
  ariaLabel,
  prefix,
  children
}: {
  label: string
  active: boolean
  value: string
  onChange: (value: string) => void
  ariaLabel: string
  prefix?: ReactNode
  children: ReactNode
}) {
  return (
    <label className={`m-chip ${active ? 'm-chip--active' : ''}`}>
      {prefix}
      <span>{label}</span>
      <ChevronDown size={13} strokeWidth={2.4} aria-hidden="true" />
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel}>
        {children}
      </select>
    </label>
  )
}

export function MobileTopBar({
  onTrip,
  themeButton,
  mode,
  onModeChange,
  stationFilter,
  placeFilter,
  countries,
  brands,
  venueBrands,
  provinces,
  placeTags,
  localMatchCount,
  searchFocus,
  anchorPoint,
  onStationFilterChange,
  onPlaceFilterChange,
  onPickAnchor,
  onClearAnchor,
  onNearMe,
  onReset,
  locating,
  nearMeActive,
  nearMeRadiusKm,
  onRadiusChange
}: MobileTopBarProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const count =
    Number(stationFilter.venueBrand !== 'all') + Number(stationFilter.vetcPartner) +
    [
      stationFilter.charge,
      stationFilter.status,
      stationFilter.type,
      stationFilter.country,
      stationFilter.province
    ].filter((v) => v !== 'all').length +
    Number(stationFilter.onlySaved) +
    Number(stationFilter.onlyAvailable) +
    Number(stationFilter.sort !== 'auto')
  const query = mode === 'stations' ? stationFilter.query : placeFilter.query
  const setQuery = (q: string) => {
    if (mode === 'stations') onStationFilterChange({ ...stationFilter, query: q })
    else onPlaceFilterChange({ ...placeFilter, query: q })
  }

  const isDefault =
    mode === 'stations'
      ? stationFilter.query === '' &&
        stationFilter.country === 'all' &&
        stationFilter.status === 'all' &&
        stationFilter.type === 'all' &&
        stationFilter.vehicle === 'all' &&
        stationFilter.brand === 'all' && stationFilter.venueBrand === 'all' && !stationFilter.vetcPartner &&
        stationFilter.province === 'all' &&
        stationFilter.charge === 'all' &&
        !stationFilter.onlySaved &&
        !stationFilter.onlyAvailable &&
        stationFilter.sort === 'auto' &&
        !nearMeActive &&
        !anchorPoint
      : placeFilter.query === '' &&
        placeFilter.country === 'all' &&
        placeFilter.province === 'all' &&
        placeFilter.tag === 'all' &&
        !placeFilter.nearStationOnly &&
        !placeFilter.hasHoursOnly &&
        !nearMeActive &&
        !anchorPoint

  const selectedBrandMeta = stationFilter.brand !== 'all' ? getBrandMeta(stationFilter.brand) : null
  const activeChargeOption = CHARGE_FILTER_OPTIONS.find((o) => o.value === stationFilter.charge)

  return (
    <div className="m-topbar">
      <div className="m-mode-bar" role="tablist" aria-label="Chọn loại địa điểm">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'stations'}
          className={`m-mode-pill ${mode === 'stations' ? 'm-mode-pill--stations' : ''}`}
          onClick={() => onModeChange('stations')}
        >
          <Zap size={13} strokeWidth={2.4} aria-hidden="true" />
          <span>Trạm sạc</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'cafes'}
          className={`m-mode-pill ${mode === 'cafes' ? 'm-mode-pill--cafes' : ''}`}
          onClick={() => onModeChange('cafes')}
        >
          <Coffee size={13} strokeWidth={2.4} aria-hidden="true" />
          <span>Cà phê</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'food'}
          className={`m-mode-pill ${mode === 'food' ? 'm-mode-pill--food' : ''}`}
          onClick={() => onModeChange('food')}
        >
          <Utensils size={13} strokeWidth={2.4} aria-hidden="true" />
          <span>Ăn uống</span>
        </button>
        <button type="button" className="m-mode-pill trip-launch" onClick={onTrip}>
          <Route size={13} /> Lịch trình
        </button>
      </div>

      <div className="m-search">
        <Search size={17} strokeWidth={2.2} aria-hidden="true" />
        <input
          type="text"
          placeholder={
            mode === 'stations'
              ? 'Tìm trạm, mã, địa chỉ…'
              : mode === 'cafes'
                ? 'Tìm cà phê, địa chỉ…'
                : 'Tìm quán, món ăn…'
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Tìm địa điểm"
        />
        {query && (
          <button
            type="button"
            className="m-search__clear"
            onClick={() => setQuery('')}
            aria-label="Xóa từ khóa"
          >
            <X size={15} strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}
        {themeButton}
      </div>

      <AddressSuggest
        query={query}
        localMatchCount={localMatchCount}
        focus={searchFocus}
        variant="mobile"
        onPickAnchor={onPickAnchor}
      />

      <div className={mode === 'stations' ? 'm-chips m-chips--stations' : 'm-chips'}>
        {anchorPoint && (
          <button
            type="button"
            className="m-chip m-chip--btn m-chip--anchor"
            onClick={onClearAnchor}
            aria-label={`Bỏ khu vực ${anchorPoint.label}`}
          >
            <MapPin size={13} strokeWidth={2.4} aria-hidden="true" />
            <span>{anchorPoint.label}</span>
            <X size={12} strokeWidth={2.5} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className={`m-chip m-chip--btn ${nearMeActive ? 'm-chip--primary' : ''}`}
          onClick={onNearMe}
          disabled={locating}
        >
          <LocateFixed size={13} strokeWidth={2.4} aria-hidden="true" />
          <span>{locating ? 'Định vị…' : nearMeActive ? nearMeRadiusKm + ' km' : 'Gần tôi'}</span>
        </button>
        {mode !== 'stations' && (
          <>
            {nearMeActive && (
              <ChipSelect
                label={`${nearMeRadiusKm} km`}
                active
                value={String(nearMeRadiusKm)}
                onChange={(v) => onRadiusChange(Number(v))}
                ariaLabel="Bán kính gần tôi"
              >
                {RADIUS_OPTIONS.map((km) => (
                  <option key={km} value={km}>
                    Bán kính {km} km
                  </option>
                ))}
              </ChipSelect>
            )}
            {!isDefault && (
              <button
                type="button"
                className="m-chip m-chip--btn"
                onClick={onReset}
                aria-label="Đặt lại bộ lọc"
              >
                <RotateCcw size={13} strokeWidth={2.4} aria-hidden="true" />
                <span>Đặt lại</span>
              </button>
            )}
          </>
        )}
        {mode === 'stations' ? (
          <>
            <ChipSelect
              label={
                stationFilter.vehicle === 'all'
                  ? 'Loại xe'
                  : stationFilter.vehicle === 'car'
                    ? 'Ô tô'
                    : stationFilter.vehicle === 'bike'
                      ? 'Xe máy'
                      : 'Chưa rõ'
              }
              active={stationFilter.vehicle !== 'all'}
              value={stationFilter.vehicle}
              onChange={(v) =>
                onStationFilterChange({
                  ...stationFilter,
                  vehicle: v as StationFilter['vehicle']
                })
              }
              ariaLabel="Lọc theo loại xe"
            >
              <option value="all">Mọi loại xe</option>
              <option value="car">Ô tô điện</option>
              <option value="bike">Xe máy điện</option>
              <option value="unknown">Chưa rõ loại xe</option>
            </ChipSelect>
            <ChipSelect
              label={selectedBrandMeta ? selectedBrandMeta.name : 'Mạng sạc'}
              active={stationFilter.brand !== 'all'}
              value={stationFilter.brand}
              onChange={(v) => onStationFilterChange({ ...stationFilter, brand: v })}
              ariaLabel="Lọc theo hãng"
              prefix={
                selectedBrandMeta ? (
                  <img className="m-chip__logo" src={selectedBrandMeta.logo} alt="" aria-hidden="true" />
                ) : undefined
              }
            >
              <option value="all">Mọi mạng sạc</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </ChipSelect>
            <button
              className={`m-chip m-chip--btn ${count ? 'm-chip--active' : ''}`}
              onClick={() => dialog.current?.showModal()}
              aria-haspopup="dialog"
            >
              <SlidersHorizontal size={15} /> Lọc{count > 0 ? ' · ' + count : ''}
            </button>
            <dialog ref={dialog} className="station-filters" aria-labelledby="filters-heading">
              <header>
                <h2 id="filters-heading">Bộ lọc trạm sạc</h2>
                <button onClick={() => dialog.current?.close()} aria-label="Đóng bộ lọc">
                  <X />
                </button>
              </header>
              <div className="station-filters__body">
                <p>Chỉ hiện trạm có dữ liệu khớp với lựa chọn. Trạng thái được ghi nhận theo đợt.</p>
                <NetworkFilters filter={stationFilter} venueBrands={venueBrands} onChange={onStationFilterChange} />
                {nearMeActive && (
                  <ChipSelect
                    label={`${nearMeRadiusKm} km`}
                    active
                    value={String(nearMeRadiusKm)}
                    onChange={(v) => onRadiusChange(Number(v))}
                    ariaLabel="Bán kính gần tôi"
                  >
                    {RADIUS_OPTIONS.map((km) => (
                      <option key={km} value={km}>
                        Bán kính {km} km
                      </option>
                    ))}
                  </ChipSelect>
                )}
                <button
                  className={`m-chip m-chip--btn ${stationFilter.onlySaved ? 'm-chip--active' : ''}`}
                  aria-pressed={stationFilter.onlySaved}
                  onClick={() =>
                    onStationFilterChange({ ...stationFilter, onlySaved: !stationFilter.onlySaved })
                  }
                >
                  <Heart size={16} /> Trạm đã lưu
                </button>
                <button
                  type="button"
                  className={`m-chip m-chip--btn ${stationFilter.onlyAvailable ? 'm-chip--active' : ''}`}
                  aria-pressed={stationFilter.onlyAvailable}
                  onClick={() =>
                    onStationFilterChange({
                      ...stationFilter,
                      onlyAvailable: !stationFilter.onlyAvailable
                    })
                  }
                >
                  <CheckCircle2 size={13} strokeWidth={2.4} aria-hidden="true" />
                  <span>Từng báo trống</span>
                </button>
                <ChipSelect
                  label={activeChargeOption ? activeChargeOption.shortLabel : 'Loại sạc'}
                  active={stationFilter.charge !== 'all'}
                  value={stationFilter.charge}
                  onChange={(v) =>
                    onStationFilterChange({ ...stationFilter, charge: v as ChargeFilter })
                  }
                  ariaLabel="Lọc theo loại sạc"
                  prefix={<Zap size={13} strokeWidth={2.4} aria-hidden="true" />}
                >
                  {CHARGE_FILTER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </ChipSelect>
                {countries.length > 1 && (
                  <ChipSelect
                    label={
                      stationFilter.country === 'all'
                        ? 'Quốc gia'
                        : (COUNTRY_LABELS[stationFilter.country] ?? stationFilter.country)
                    }
                    active={stationFilter.country !== 'all'}
                    value={stationFilter.country}
                    onChange={(v) =>
                      onStationFilterChange({ ...stationFilter, country: v, province: 'all' })
                    }
                    ariaLabel="Lọc theo quốc gia"
                  >
                    <option value="all">Mọi quốc gia</option>
                    {countries.map((c) => (
                      <option key={c} value={c}>
                        {COUNTRY_LABELS[c] ?? c}
                      </option>
                    ))}
                  </ChipSelect>
                )}
                <ChipSelect
                  label={stationFilter.province === 'all' ? 'Tỉnh / TP' : stationFilter.province}
                  active={stationFilter.province !== 'all'}
                  value={stationFilter.province}
                  onChange={(v) => onStationFilterChange({ ...stationFilter, province: v })}
                  ariaLabel="Lọc theo tỉnh thành"
                >
                  <option value="all">Mọi tỉnh / TP</option>
                  {provinces.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </ChipSelect>
                <ChipSelect
                  label={stationFilter.status === 'all' ? 'Trạng thái' : stationFilter.status}
                  active={stationFilter.status !== 'all'}
                  value={stationFilter.status}
                  onChange={(v) =>
                    onStationFilterChange({
                      ...stationFilter,
                      status: v as StationFilter['status']
                    })
                  }
                  ariaLabel="Lọc theo trạng thái"
                >
                  <option value="all">Mọi trạng thái</option>
                  <option value="Đang hoạt động">Đang hoạt động</option>
                  <option value="Tạm dừng">Tạm dừng</option>
                  <option value="Chưa rõ">Chưa rõ</option>
                </ChipSelect>
                <ChipSelect
                  label={stationFilter.type === 'all' ? 'Quyền sử dụng' : stationFilter.type}
                  active={stationFilter.type !== 'all'}
                  value={stationFilter.type}
                  onChange={(v) =>
                    onStationFilterChange({ ...stationFilter, type: v as StationFilter['type'] })
                  }
                  ariaLabel="Lọc theo loại trạm"
                >
                  <option value="all">Mọi loại</option>
                  <option value="Công cộng">Công cộng</option>
                  <option value="Cá nhân">Cá nhân</option>
                  <option value="Chưa rõ">Chưa rõ</option>
                </ChipSelect>
                <ChipSelect
                  label={
                    stationFilter.sort === 'auto'
                      ? 'Sắp xếp'
                      : stationFilter.sort === 'power'
                        ? 'Công suất cao'
                        : 'Nhiều trụ từng báo trống'
                  }
                  active={stationFilter.sort !== 'auto'}
                  value={stationFilter.sort}
                  onChange={(v) => onStationFilterChange({ ...stationFilter, sort: v as SortMode })}
                  ariaLabel="Sắp xếp danh sách"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </ChipSelect>
              </div>
              <footer>
                <button disabled={isDefault} onClick={onReset}>
                  Đặt lại
                </button>
                <button onClick={() => dialog.current?.close()} aria-live="polite">
                  Xem {localMatchCount.toLocaleString('vi-VN')} trạm
                </button>
              </footer>
            </dialog>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`m-chip m-chip--btn ${placeFilter.nearStationOnly ? 'm-chip--active' : ''}`}
              aria-pressed={placeFilter.nearStationOnly}
              onClick={() =>
                onPlaceFilterChange({
                  ...placeFilter,
                  nearStationOnly: !placeFilter.nearStationOnly
                })
              }
            >
              <Zap size={13} strokeWidth={2.4} aria-hidden="true" />
              <span>Gần trạm sạc</span>
            </button>
            <ChipSelect
              label={placeFilter.province === 'all' ? 'Tỉnh / TP' : placeFilter.province}
              active={placeFilter.province !== 'all'}
              value={placeFilter.province}
              onChange={(v) => onPlaceFilterChange({ ...placeFilter, province: v })}
              ariaLabel="Lọc theo tỉnh thành"
            >
              <option value="all">Mọi tỉnh / TP</option>
              {provinces.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </ChipSelect>
            {placeTags.length > 0 && (
              <ChipSelect
                label={placeFilter.tag === 'all' ? 'Phong cách' : placeFilter.tag}
                active={placeFilter.tag !== 'all'}
                value={placeFilter.tag}
                onChange={(v) => onPlaceFilterChange({ ...placeFilter, tag: v })}
                ariaLabel="Lọc theo phong cách"
              >
                <option value="all">Tất cả phong cách</option>
                {placeTags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </ChipSelect>
            )}
            <button
              type="button"
              className={`m-chip m-chip--btn ${placeFilter.hasHoursOnly ? 'm-chip--active' : ''}`}
              aria-pressed={placeFilter.hasHoursOnly}
              onClick={() =>
                onPlaceFilterChange({ ...placeFilter, hasHoursOnly: !placeFilter.hasHoursOnly })
              }
            >
              <Clock size={13} strokeWidth={2.4} aria-hidden="true" />
              <span>Có giờ mở</span>
            </button>
          </>
        )}
      </div>
    </div>
  )
}

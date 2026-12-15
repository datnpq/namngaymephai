import type { StationFilter } from '../types'
import { ChevronDown } from 'lucide-react'

interface Props {
  filter: StationFilter
  venueBrands: string[]
  onChange: (filter: StationFilter) => void
}

export function NetworkFilters({ filter, venueBrands, onChange }: Props) {
  return (
    <>
      <div className="filter-bar__row network-filters">
        <label className="select">
          <select
            aria-label="Hãng xe tại điểm sạc"
            value={filter.venueBrand}
            onChange={e => onChange({ ...filter, venueBrand: e.target.value })}
          >
            <option value="all">Hãng xe tại điểm sạc</option>
            {venueBrands.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
          <ChevronDown className="select__chevron" size={15} aria-hidden="true" />
        </label>
        <button
          className={`toggle-pill toggle-pill--inline ${filter.vetcPartner ? 'toggle-pill--active' : ''}`}
          aria-pressed={filter.vetcPartner}
          onClick={() => onChange({ ...filter, vetcPartner: !filter.vetcPartner })}
        >Đối tác VETC</button>
      </div>
      {filter.vetcPartner && <p className="snapshot-note">Lọc theo mạng đối tác. Kiểm tra từng trụ trong ứng dụng VETC trước khi đi.</p>}
    </>
  )
}

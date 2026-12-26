import { tr } from '../i18n'
import type { StationFilter } from '../types'
import { Picker } from './Picker'
import { VETC_LOGO } from '../utils/brands'

interface Props {
  filter: StationFilter
  venueBrands: string[]
  onChange: (filter: StationFilter) => void
}

export function NetworkFilters({ filter, venueBrands, onChange }: Props) {
  return (
    <>
      <div className="filter-bar__row network-filters">
        <Picker title={tr("Hãng xe tại điểm sạc")} value={filter.venueBrand}
          onChange={venueBrand => onChange({ ...filter, venueBrand })}
          choices={[{ value: 'all', label: 'Hãng xe tại điểm sạc' },
            ...venueBrands.map(b => ({ value: b, label: b, mark: b }))]} />
        <button
          className={`toggle-pill toggle-pill--inline ${filter.vetcPartner ? 'toggle-pill--active' : ''}`}
          aria-pressed={filter.vetcPartner}
          onClick={() => onChange({ ...filter, vetcPartner: !filter.vetcPartner })}
        ><img className="vetc-logo" src={VETC_LOGO} alt="" /> {tr("Đối tác VETC")}</button>
      </div>
      {filter.vetcPartner && <p className="snapshot-note">{tr("Lọc theo mạng đối tác. Kiểm tra từng trụ trong ứng dụng VETC trước khi đi.")}</p>}
    </>
  )
}

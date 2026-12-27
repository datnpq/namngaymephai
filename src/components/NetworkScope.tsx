import { tr, locale } from '../i18n'
import { Car } from 'lucide-react'
import { getBrandMeta, VETC_LOGO } from '../utils/brands'
import type { NetworkScope as Scope, VehicleOption } from '../community/vehicles'

interface NetworkScopeProps {
  value: Scope
  vinfastCount: number
  othersCount: number
  vehicle: VehicleOption | null
  vetcOnly: boolean
  vetcCount: number
  onChange: (scope: Scope) => void
  brand: string
  onQuick: (brand: string) => void
  onPickVehicle: () => void
}

// Chọn nhanh: tất cả, chỉ VinFast, hay chỉ các mạng sạc khác (TMT, SolarEV, Esky, EV One…).
export function NetworkScope(props: NetworkScopeProps) {
  const { value, vinfastCount, othersCount, vehicle, vetcOnly, vetcCount, onChange, brand, onQuick, onPickVehicle } = props
  const carLabel = vehicle?.brand === 'Wuling' && vehicle.id !== 'wuling'
    ? vehicle.label.replace('Wuling ', '') : vehicle?.label.replace(/ \(.*\)$/, '') ?? 'Chọn xe'
  const options: { id: Scope; label: string; count?: number }[] = [
    { id: 'all', label: 'Tất cả', count: vinfastCount + othersCount },
    { id: 'vinfast', label: 'VinFast', count: vinfastCount },
    { id: 'others', label: 'Ngoài VinFast', count: othersCount }
  ]
  return (
    <>
    <div className="net-scope">
      <div className="net-scope__seg" role="radiogroup" aria-label={tr("Mạng sạc")}>
        {options.map((o) => (
          <button
            type="button"
            role="radio"
            key={o.id}
            aria-checked={value === o.id}
            className="net-scope__btn"
            onClick={() => onChange(o.id)}
          >
            {tr(o.label)}
            {o.count !== undefined && <small>{o.count.toLocaleString(locale)}</small>}
          </button>
        ))}
      </div>
      <button type="button" className="net-scope__car" onClick={onPickVehicle} title={tr(vehicle?.label ?? "Xe của tôi")} aria-label={vehicle ? tr("Xe của tôi · ") + tr(vehicle.label) : tr("Chọn xe")}>
        <Car size={14} aria-hidden="true" />
        <span>{tr(carLabel)}</span>
      </button>
    </div>
    {value === 'others' && (
      <div className="net-quick" role="group" aria-label={tr("Lọc nhanh mạng sạc")}>
        <button
          type="button" aria-pressed={vetcOnly} onClick={() => onQuick('vetc')}
          title={tr("Mạng đối tác VETC. Kiểm tra từng điểm trên ứng dụng VETC.")}
        >
          <img className="vetc-logo" src={VETC_LOGO} alt="" /> VETC {vetcCount}
        </button>
        {['TMT-EGREEN', 'SolarEV', 'ESKY Charge', 'ChargeLink'].map(name => (
          <button key={name} type="button" aria-pressed={brand === name}
            title={tr(name)} onClick={() => onQuick(name)}>
            <img className="vetc-logo" src={getBrandMeta(name).logo} alt="" /> {tr(name === 'TMT-EGREEN' ? 'TMT' : name === 'ESKY Charge' ? 'Esky' : name)}
          </button>
        ))}
      </div>
    )}
    </>
  )
}

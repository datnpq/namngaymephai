import { Car } from 'lucide-react'
import type { NetworkScope as Scope, VehicleOption } from '../community/vehicles'

interface NetworkScopeProps {
  value: Scope
  vinfastCount: number
  othersCount: number
  vehicle: VehicleOption | null
  onChange: (scope: Scope) => void
  onPickVehicle: () => void
}

// Chọn nhanh: tất cả, chỉ VinFast, hay chỉ các mạng sạc khác (TMT, SolarEV, Esky, EV One…).
export function NetworkScope({ value, vinfastCount, othersCount, vehicle, onChange, onPickVehicle }: NetworkScopeProps) {
  const options: { id: Scope; label: string; count?: number }[] = [
    { id: 'all', label: 'Tất cả' },
    { id: 'vinfast', label: 'VinFast', count: vinfastCount },
    { id: 'others', label: 'Ngoài VinFast', count: othersCount }
  ]
  return (
    <div className="net-scope">
      <div className="net-scope__seg" role="radiogroup" aria-label="Mạng sạc">
        {options.map((o) => (
          <button
            type="button"
            role="radio"
            key={o.id}
            aria-checked={value === o.id}
            className="net-scope__btn"
            onClick={() => onChange(o.id)}
          >
            {o.label}
            {o.count !== undefined && <small>{o.count.toLocaleString('vi-VN')}</small>}
          </button>
        ))}
      </div>
      <button type="button" className="net-scope__car" onClick={onPickVehicle} title="Xe của tôi">
        <Car size={14} aria-hidden="true" />
        <span>{vehicle ? vehicle.label.replace(/ \(.*\)$/, '') : 'Xe của tôi?'}</span>
      </button>
    </div>
  )
}

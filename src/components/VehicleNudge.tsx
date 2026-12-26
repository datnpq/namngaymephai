import { tr, locale } from '../i18n'
import { useState } from 'react'
import { Car, X } from 'lucide-react'

const KEY = 'nnmp.vehicleNudge'

// Lời mời nhẹ nhàng: chọn xe để app lọc đúng trạm. Tắt một lần là không hiện lại.
export function VehicleNudge({ othersCount, onPick }: { othersCount: number; onPick: () => void }) {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(KEY) === '1'
    } catch {
      return false
    }
  })
  if (hidden) return null
  const dismiss = () => {
    try {
      localStorage.setItem(KEY, '1')
    } catch {
      // bỏ qua
    }
    setHidden(true)
  }
  return (
    <div className="vehicle-nudge">
      <Car size={20} aria-hidden="true" />
      <p>
        <strong>{tr("Bạn đi xe gì?")}</strong> {tr("Wuling, BYD, MG… chọn xe là app gom")} {othersCount.toLocaleString(locale)} {tr("trạm ngoài VinFast cho bạn.")}
      </p>
      <button type="button" className="vehicle-nudge__go" onClick={onPick}>{tr("Chọn xe")}</button>
      <button type="button" className="vehicle-nudge__x" aria-label={tr("Ẩn gợi ý")} onClick={dismiss}>
        <X size={14} />
      </button>
    </div>
  )
}

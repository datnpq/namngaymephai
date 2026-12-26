import { tr } from '../i18n'
import { Tent, BatteryPlus, Coffee, Fuel, Utensils, Zap } from 'lucide-react'
import { prefetchPlaces } from '../data/places'
import type { AppMode } from '../types'

export const placeUnits = { cafes: 'quán cà phê', food: 'quán ăn', fuel: 'cây xăng', swap: 'trạm đổi pin', camping: 'điểm dã ngoại' }
const tabs = [
  ['stations', 'Trạm sạc', 'Sạc', Zap],
  ['swap', 'Đổi pin', 'Đổi pin', BatteryPlus],
  ['fuel', 'Cây xăng', 'Xăng', Fuel],
  ['camping', 'Camping', 'Trại', Tent],
  ['cafes', 'Cà phê', 'Cà phê', Coffee],
  ['food', 'Ăn uống', 'Ăn uống', Utensils]
] as const

export function ModeTabs({ mobile, mode, onChange }: {
  mobile?: boolean; mode: AppMode; onChange: (mode: AppMode) => void
}) {
  const base = mobile ? 'm-mode-pill' : 'mode-tab'
  return tabs.map(([key, label, short, Icon]) => {
    const prepare = () => { if (key !== 'stations') prefetchPlaces(key) }
    return <button key={key} type="button" role="tab" aria-selected={mode === key}
      aria-label={tr(label)} className={base + (mode === key ? ' ' + base + '--' + key : '')}
      onClick={() => onChange(key)} onPointerEnter={mobile ? undefined : prepare} onPointerDown={prepare}>
      <Icon size={16} strokeWidth={2.3} aria-hidden="true" />
      <span>{tr(mobile ? short : label)}</span>
    </button>
  })
}

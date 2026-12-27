import { tr } from '../../i18n'
import { Heart, Map as MapIcon, Route, UserRound } from 'lucide-react'

export type NavTab = 'map' | 'saved' | 'trip' | 'me'

const TABS = [
  ['map', 'Bản đồ', MapIcon],
  ['saved', 'Đã lưu', Heart],
  ['trip', 'Lịch trình', Route],
  ['me', 'Tôi', UserRound]
] as const

interface Props {
  active: NavTab
  photoUrl?: string | null
  onChange: (tab: NavTab) => void
}

/** Thanh điều hướng dưới cùng trên điện thoại (web và app). Máy xoay ngang thì đứng dọc bên trái. */
export function BottomNav({ active, photoUrl, onChange }: Props) {
  return (
    <nav className="m-nav" aria-label={tr('Điều hướng chính')}>
      {TABS.map(([tab, label, Icon]) => (
        <button key={tab} type="button" className="m-nav__tab" aria-current={active === tab ? 'page' : undefined}
          onClick={() => onChange(tab)}>
          <span className="m-nav__icon">
            {tab === 'me' && photoUrl
              ? <img src={photoUrl} alt="" referrerPolicy="no-referrer" />
              : <Icon size={21} strokeWidth={2.2} aria-hidden="true" />}
          </span>
          <span>{tr(label)}</span>
        </button>
      ))}
    </nav>
  )
}

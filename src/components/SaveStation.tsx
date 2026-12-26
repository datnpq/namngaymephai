import { tr } from '../i18n'
import { Heart } from 'lucide-react'

interface SaveStationProps {
  saved: boolean
  onToggle: () => void
  name: string
}

export function SaveStation({ saved, onToggle, name }: SaveStationProps) {
  return (
    <button
      type="button"
      aria-label={`${tr(saved ? 'Bỏ lưu trạm' : 'Lưu trạm')} ${name}`}
      title={tr(saved ? 'Bỏ lưu trạm' : 'Lưu trên thiết bị này')}
      aria-pressed={saved}
      onClick={onToggle}
      className="save-station"
    >
      <Heart size={20} fill={saved ? 'currentColor' : 'none'} />
    </button>
  )
}

import { tr, locale } from '../i18n'
import { useId, useRef, useState } from 'react'
import { Bike, Car, Check, ChevronDown, CircleHelp, LayoutGrid, Search, X, Zap } from 'lucide-react'
import { getBrandMeta } from '../utils/brands'
import { normalizeText } from '../utils/text'
import type { StationFilter } from '../types'

interface Choice {
  value: string
  label: string
  mark?: string
  detail?: string
}

function Icon({ mark }: { mark?: string }) {
  if (!mark) return <LayoutGrid size={18} />
  if (mark === 'car') return <Car size={21} />
  if (mark === 'bike') return <Bike size={21} />
  if (mark === 'unknown') return <CircleHelp size={20} />
  if (mark === 'Khác') return <Zap size={18} />
  if (mark === 'Omoda & Jaecoo') return <span className="double-mark">
    <img src="/icons/marks/omoda.png" alt="" /><img src="/icons/marks/jaecoo.png" alt="" />
  </span>
  return <img src={getBrandMeta(mark).logo} alt="" />
}

interface Props {
  title: string
  choices: Choice[]
  value: string
  onChange: (choice: string) => void
}

export function Picker({ title, choices, value, onChange }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [query, setQuery] = useState('')
  const current = choices.find(o => o.value === value)
  const key = (s: string) => normalizeText(s).replace(/\s/g, '')
  const shown = choices.filter(o => key(o.label).includes(key(query)) || key(tr(o.label)).includes(key(query)))
  return <>
    <button className="pick-open" type="button" aria-haspopup="dialog"
      aria-label={tr(title) + ' · ' + tr(current?.label ?? '')}
      onClick={() => {
        dialog.current?.showModal()
        dialog.current?.querySelector('.pick-list')?.scrollTo(0, 0)
      }}>
      <Icon mark={current?.mark} />
      <span>{tr(current?.label ?? title)}</span>
      <ChevronDown size={15} />
    </button>
    <dialog className="pick-dialog" aria-labelledby={id} ref={dialog} onClose={() => setQuery('')}
      onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
      <div className="pick-shell">
        <div className="pick-head">
          <h2 id={id}>{tr(title)}</h2>
          <button type="button" aria-label={tr('Đóng ') + tr(title)} onClick={() => dialog.current?.close()}><X size={20} /></button>
        </div>
        {choices.length > 8 && <label className="pick-search"><Search size={18} />
          <input type="search" placeholder={tr("Tìm nhanh…")} aria-label={tr('Tìm ') + tr(title)}
            value={query} onChange={e => setQuery(e.target.value)} />
        </label>}
        <div className="pick-list">
          {shown.map(o => <button className="pick-item" type="button" key={o.value}
            aria-pressed={value === o.value} onClick={() => { dialog.current?.close(); onChange(o.value) }}>
            <span className="pick-icon"><Icon mark={o.mark} /></span>
            <span>{tr(o.label)}{o.detail && <small>{tr(o.detail)}</small>}</span>
            {value === o.value && <Check size={17} />}
          </button>)}
          {!shown.length && <p>{tr("Không có kết quả. Thử từ khóa khác.")}</p>}
        </div>
      </div>
    </dialog>
  </>
}

export function Networks({ brands, value, onChange, counts, vetc }: {
  brands: string[]; value: string; onChange: (v: string) => void
  counts?: Record<string, number>; vetc?: boolean
}) {
  return <Picker title={tr("Mạng sạc")} value={value} onChange={onChange} choices={[
    { value: 'all', label: 'Mọi mạng sạc' },
    ...(vetc ? [{ value: 'others', label: 'Ngoài VinFast' }, { value: 'vetc', label: 'Đối tác VETC', mark: 'vetc' }] : []),
    ...brands.map(b => ({ value: b, label: b, mark: b,
      detail: counts ? (counts[b] ?? 0).toLocaleString(locale) + ' trạm' : undefined }))
  ]} />
}

export function Vehicles({ value, onChange }: {
  value: StationFilter['vehicle']; onChange: (v: StationFilter['vehicle']) => void
}) {
  return <Picker title={tr("Loại xe")} value={value} onChange={v => onChange(v as StationFilter['vehicle'])}
    choices={[
      { value: 'all', label: 'Mọi loại xe' },
      { value: 'car', label: 'Ô tô điện', mark: 'car' },
      { value: 'bike', label: 'Xe máy điện', mark: 'bike' },
      { value: 'unknown', label: 'Chưa rõ loại xe', mark: 'unknown' }
    ]} />
}

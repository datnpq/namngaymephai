import { tr } from '../i18n'
import { useState } from 'react'
import { Check } from 'lucide-react'

export function PlaceTags({ tags, value, onChange, multi }: {
  multi?: boolean
  tags: string[]; value: string; onChange: (tag: string) => void
}) {
  const [expanded,setExpanded] = useState(false)
  const selected = value.split('|')
  const types = ['Camping','Glamping','Bãi RV','Dã ngoại tự nhiên','Picnic']
  const visible = multi ? [
    ...types.filter(t => tags.includes(t)),
    ...tags.filter(t => !types.includes(t) && (expanded || selected.includes(t)))
  ] : tags
  function pick(tag: string) {
    if (!multi || tag === 'all') return onChange(tag === value ? 'all' : tag)
    const next = selected.filter(t=>t !== 'all' && t !== tag && !(types.includes(tag) && types.includes(t)))
    if (!selected.includes(tag)) next.push(tag)
    onChange(next.join('|') || 'all')
  }
  if (!tags.length) return null
  return <div className="place-tags" role="group" aria-label={tr("Lọc theo đặc điểm")}>
    {['all', ...visible].map(tag =>
      <button type="button" key={tag} aria-pressed={selected.includes(tag)}
        onClick={() => pick(tag)}>
        {selected.includes(tag) && <Check size={14} />}
        {tr(tag === 'all' ? 'Tất cả' : tag)}
      </button>)}
    {multi && tags.length > 5 && <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      {tr(expanded ? 'Thu gọn' : 'Thêm tiện ích +')}
    </button>}
  </div>
}

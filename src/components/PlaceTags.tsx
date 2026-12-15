import { Check } from 'lucide-react'

export function PlaceTags({ tags, value, onChange }: {
  tags: string[]; value: string; onChange: (tag: string) => void
}) {
  if (!tags.length) return null
  return <div className="place-tags" role="group" aria-label="Phong cách và loại quán">
    {['all', ...tags].map(tag =>
      <button type="button" key={tag} aria-pressed={tag === value}
        onClick={() => onChange(tag === value ? 'all' : tag)}>
        {value === tag && <Check size={14} />}
        {tag === 'all' ? 'Tất cả' : tag}
      </button>)}
  </div>
}

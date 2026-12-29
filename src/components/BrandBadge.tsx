import { tr } from '../i18n'
import type { CSSProperties } from 'react'
import { getBrandMeta } from '../utils/brands'

interface BrandBadgeProps {
  brand: string
  size?: 'sm' | 'md'
  showName?: boolean
}

export function BrandBadge({ brand, size = 'sm', showName = true }: BrandBadgeProps) {
  const meta = getBrandMeta(brand)
  const style = {
    '--brand-color': meta.color,
    '--brand-bg': meta.softBg,
    '--brand-border': meta.border
  } as CSSProperties

  return (
    <span className={`brand-badge brand-badge--${size}`} style={style}>
      <img
        className="brand-badge__logo"
        src={meta.logo}
        alt={tr(showName ? '' : meta.name)}
        aria-hidden={showName || undefined}
        loading="lazy"
      />
      {showName && <span className="brand-badge__name">{meta.name === 'Khác' || meta.name === 'Chưa rõ mạng' ? tr(meta.name) : meta.name}</span>}
    </span>
  )
}

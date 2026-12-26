import { useState } from 'react'
import { Download, Share2 } from 'lucide-react'
import type { Profile } from '../community/api'
import type { Badge } from '../community/rules'
import { tr } from '../i18n'
import { shareAchievement } from '../utils/share'

function badgeCanvas(badge: Badge, rank: string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1080
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  const ink = '#191936'
  ctx.fillStyle = '#333ad7'
  ctx.fillRect(0, 0, 1080, 1080)
  ctx.lineWidth = 9
  ctx.strokeStyle = ink
  for (const offset of [18, 0]) {
    ctx.fillStyle = offset ? ink : '#fff9ed'
    ctx.beginPath()
    ctx.roundRect(56 + offset, 56 + offset, 950, 950, 64)
    ctx.fill()
    ctx.stroke()
  }
  ctx.textAlign = 'center'
  const line = (text: string, y: number, size: number, color = ink) => {
    ctx.font = '800 ' + size + 'px system-ui'
    ctx.fillStyle = color
    ctx.fillText(text, 531, y, 870)
  }
  line(tr('Nằm Ngay Mé Phải'), 171, 50, '#333ad7')
  ctx.fillStyle = '#ffca42'
  ctx.beginPath()
  ctx.arc(531, 397, 165, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  line(badge.icon, 459, 175)
  line(tr(badge.name), 687, 82)
  line(tr(badge.description), 759, 38)
  line(rank, 862, 43, '#333ad7')
  line('namngaymephai.com', 950, 32)
  return canvas
}

function downloadBadge(badge: Badge, rank: string) {
  const canvas = badgeCanvas(badge, rank)
  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = 'local-right-' + badge.id + '.png'
  a.click()
}

export function BadgeShelf({ profile, level }: { profile: Profile; level: number }) {
  const [expanded, setExpanded] = useState(false)
  const [selected, select] = useState('')
  const [message, setMessage] = useState('')
  const badges = profile.badges.filter(b => b.goal > 0).sort((a, b) => b.current / b.goal - a.current / a.goal)
  const earned = badges.filter(b => b.earned)
  const active = earned.find(b => b.id === selected) ?? earned[0]
  const rank = tr('Cấp') + ' ' + level + ' · ' + tr(profile.level) + ' · ' + profile.points + ' ' + tr('điểm')
  if (!badges.length) return null
  async function share(b: Badge) {
    setMessage('')
    const title = tr('Nằm Ngay Mé Phải')
    const text = [b.icon + ' ' + tr(b.name), tr(b.description), rank, title].join('\n')
    let file: File | undefined
    if (typeof navigator.canShare === 'function') {
      try {
        const blob = await new Promise<Blob | null>(resolve => badgeCanvas(b, rank).toBlob(resolve))
        if (blob) file = new File([blob], 'local-right-' + b.id + '.png', { type: 'image/png' })
      } catch { /* Share text on browsers without canvas export. */ }
    }
    if (await shareAchievement(b.id, title, text, file) === 'copied') setMessage(tr('Đã sao chép'))
  }
  return <section className="cm-shelf">
    <h3>{tr('Huy hiệu')} · {earned.length}/{badges.length}</h3>
    {active && <div className="cm-prize">
      <strong>{active.icon} {tr(active.name)}</strong>
      <div>
        <button type="button" onClick={() => void share(active)}><Share2 size={15} />{tr('Khoe huy hiệu')}</button>
        <button type="button" onClick={() => {
          try { downloadBadge(active, rank) } catch { setMessage(tr('Không tạo được ảnh')) }
        }}><Download size={15} />{tr('Tải ảnh')}</button>
      </div>
      <span role="status">{message}</span>
    </div>}
    <ul className="cm-badges">
      {(expanded ? badges : badges.slice(0, 4)).map(b => {
        const contents = <>
          <span className="cm-badge-icon" aria-hidden="true">{b.icon}</span>
          <strong>{tr(b.name)}</strong>
          <small>{tr(b.description)}</small>
          {b.earned ? <small>✓ {tr('Đã mở khóa')}</small> : <>
            <progress aria-label={tr(b.name)} max={b.goal} value={b.current} />
            <small>{b.current}/{b.goal}</small>
          </>}
        </>
        return <li key={b.id} className={b.earned ? 'is-earned' : ''}>
          {b.earned ? <button type="button" aria-pressed={active?.id === b.id} onClick={() => {
            select(b.id)
            setMessage('')
            document.querySelector('.cm-prize')?.scrollIntoView({ block: 'nearest' })
          }}>{contents}</button> : contents}
        </li>
      })}
    </ul>
    {badges.length > 4 && <button className="cm-expand" type="button" aria-expanded={expanded}
      onClick={() => setExpanded(!expanded)}>{tr(expanded ? 'Thu gọn bộ sưu tập' : 'Xem bộ sưu tập')} · {badges.length}</button>}
  </section>
}

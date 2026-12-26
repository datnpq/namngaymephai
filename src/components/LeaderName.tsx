import { tr } from '../i18n'
import { useState, type ReactNode } from 'react'
import { Flag } from 'lucide-react'
import { reportName } from '../community/api'
import { HIDDEN_NAME } from '../community/rules'
import { track } from '../analytics'

interface LeaderNameProps {
  id?: string | null
  nickname: string
  own: boolean
  hidden: string[]
  onHide: (id: string) => void
  children: ReactNode
}

// Tên trên bảng xếp hạng, kèm nút báo cáo tên không phù hợp (App Store và Google Play yêu cầu).
export function LeaderName({ id, nickname, own, hidden, onHide, children }: LeaderNameProps) {
  const [state, setState] = useState<'idle' | 'ask' | 'sending'>('idle')
  const [error, setError] = useState<string | null>(null)
  const isHidden = Boolean(id && hidden.includes(id))

  async function send() {
    if (!id) return
    setState('sending')
    setError(null)
    try {
      await reportName(id)
      track('name_report')
      onHide(id)
      setState('idle')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chưa gửi được, thử lại sau nhé.')
      setState('ask')
    }
  }

  return (
    <span className="cm-leader-name">
      <span className="cm-leader-line">
        {isHidden ? tr(HIDDEN_NAME) : nickname}
        {id && !own && !isHidden && state === 'idle' && (
          <button type="button" className="cm-flag" aria-label={`${tr('Báo cáo tên')} ${nickname}`} title={tr("Báo tên không phù hợp")} onClick={() => setState('ask')}>
            <Flag size={13} aria-hidden="true" />
          </button>
        )}
      </span>
      {children}
      {isHidden && <small>{tr("Bạn đã báo tên này, đang chờ duyệt")}</small>}
      {state !== 'idle' && !isHidden && (
        <span className="cm-flag-ask">
          {tr("Tên này tục tĩu, xúc phạm hoặc mạo danh?")}
          <span>
            <button type="button" onClick={send} disabled={state === 'sending'}>{tr(state === 'sending' ? 'Đang gửi…' : 'Báo và ẩn')}</button>
            <button type="button" onClick={() => { setState('idle'); setError(null) }} disabled={state === 'sending'}>{tr("Thôi")}</button>
          </span>
          {error && <span role="alert">{tr(error)}</span>}
        </span>
      )}
    </span>
  )
}

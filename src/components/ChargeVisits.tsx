import { tr } from '../i18n'
import { track } from '../analytics'
import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, X } from 'lucide-react'
import { stationVisits } from '../community/api'
import { accessLabels, payments, visitVehicle, visitVehicles, type Visit, type VisitSummary } from '../community/visits'
import { useBackHandler } from '../native/back'
import type { Station } from '../types'
import '../styles/visits.css'

interface Props {
  station: Station
  preferred?: string
  signedIn: boolean
  enabled: boolean
  onSignIn: () => void
}

export function ChargeVisits({ station, preferred, signedIn, enabled, onSignIn }: Props) {
  const [data, setData] = useState<VisitSummary>()
  const [retry, setRetry] = useState(0)
  const [more, setMore] = useState(false)
  const [failed, setFailed] = useState(false)
  const [draft, setDraft] = useState<Visit>()
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const quick = [...new Set([station.brand, 'VETC', 'Miễn phí'])].filter(p => payments.includes(p))
  useEffect(() => {
    let active = true
    setFailed(false)
    stationVisits(station.id, signedIn).then(result => {
      if (active) setData(result)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [station.id, signedIn, retry])

  function close() {
    if (!busy) setDraft(undefined)
  }
  useBackHandler(!!draft, close)
  const open = !!draft
  useEffect(() => {
    if (open) dialog.current?.showModal()
  }, [open])

  async function submit(action: Visit | 'remove') {
    setBusy(true)
    setError('')
    try {
      const result = await stationVisits(station.id, true, action)
      track(action === 'remove' ? 'charge_remove' : data?.mine ? 'charge_update' : 'charge_confirm', {
        charging_network: station.brand
      })
      setData(result)
      setDraft(undefined)
      setNotice(action === 'remove' ? 'Đã gỡ xác nhận của bạn.' : 'Cảm ơn bạn đã xác nhận!')
      setMore(false)
    } catch (e) {
      track('charge_submit_error')
      setError(e instanceof Error ? e.message : 'Chưa lưu được, thử lại nhé.')
    } finally {
      setBusy(false)
    }
  }

  const recent = data?.recent ?? []
  return <section className="visits">
    <strong><CheckCircle2 size={18} /> {tr("Xác nhận từ cộng đồng")}</strong>
    {failed ? <button onClick={() => setRetry(n => n + 1)}>{tr("Chưa tải được · Thử lại")}</button>
      : !data ? <span>{tr("Đang tải xác nhận…")}</span>
      : !recent.length ? <span>{tr("Chưa ai xác nhận sạc tại đây.")}</span>
      : <>
        {recent.slice(0, more ? 30 : 2).map((v, i) => <div className="visit-row" key={i}>
          <b>{tr(visitVehicle(v.vehicle)?.label)} · {tr(v.payment)}</b>
          <span>{tr(v.access === 'unknown' ? 'Chưa rõ quyền vào' : accessLabels[v.access])} {tr("· Báo")} {v.day.split('-').reverse().join('/')}</span>
        </div>)}
        {recent.length > 2 && <button onClick={() => setMore(!more)}>{tr(more ? 'Thu gọn' : 'Xem thêm ' + (recent.length - 2) + ' xác nhận')}</button>}
      </>}
    {notice && <span role="status">{tr(notice)}</span>}
    {enabled && data && <button className="visit-main" onClick={() => {
      track(signedIn ? 'charge_form_open' : 'charge_login_prompt')
      if (!signedIn) return onSignIn()
      setError('')
      setRemoving(false)
      setDraft(data.mine ?? { vehicle: preferred ?? '', payment: '', access: 'unknown' })
    }}>{tr(data.mine ? 'Sửa xác nhận của tôi' : signedIn ? 'Tôi đã sạc thành công' : 'Đăng nhập để xác nhận đã sạc')}</button>}

    {draft && <dialog className="visit-dialog" ref={dialog} aria-labelledby="visit-title"
      onKeyDown={e => e.stopPropagation()} onCancel={e => { e.preventDefault(); close() }}>
      <div className="visit-head"><strong id="visit-title">{tr("Đã sạc thành công")}</strong>
        <button aria-label={tr("Đóng")} onClick={close} disabled={busy}><X size={18}/></button></div>
      <div>{station.name}</div>
      <fieldset disabled={busy}>
        <label>{tr("Xe đã sạc")}
          <select value={draft.vehicle} onChange={e => setDraft({ ...draft, vehicle: e.target.value })}>
            <option value="" disabled>{tr("Chọn xe")}</option>
            {visitVehicles.map(v => <option key={v.id} value={v.id}>{tr(v.label)}</option>)}
          </select>
        </label>
        <b>{tr("Thanh toán bằng gì?")}</b>
        <div className="visit-options">
          {quick.map(p => <button key={p} aria-pressed={draft.payment === p}
            onClick={() => setDraft({ ...draft, payment: p })}>{tr(p)}</button>)}
        </div>
        <select aria-label={tr("Ứng dụng hoặc cách thanh toán khác")} value={quick.includes(draft.payment) ? '' : draft.payment}
          onChange={e => setDraft({ ...draft, payment: e.target.value })}>
          <option value="" disabled>{tr("App khác hoặc cách khác…")}</option>
          {payments.filter(p => !quick.includes(p)).map(p => <option key={p} value={p}>{tr(p)}</option>)}
        </select>
        <b>{tr("Khách ngoài vào sạc được không?")}</b>
        <div className="visit-options access">
          {(['yes', 'no', 'ask', 'unknown'] as const).map((a, i) => <button key={a} aria-pressed={draft.access === a}
            onClick={() => setDraft({ ...draft, access: a })}>{tr(['Có', 'Không', 'Cần xin phép', 'Chưa rõ'][i])}</button>)}
        </div>
        <small>{tr("Công khai xe, cách trả tiền, quyền vào và ngày báo tại trạm này. Tên bạn được ẩn.")}</small>
        {error && <span role="alert">{tr(error)}</span>}
        {removing ? <div className="visit-options access">
          <button onClick={() => setRemoving(false)}>{tr("Giữ lại")}</button>
          <button onClick={() => submit('remove')}>{tr("Đồng ý gỡ")}</button>
        </div> : <>
          <button className="visit-main" disabled={!draft.vehicle || !draft.payment} onClick={() => submit(draft)}>
            {tr(busy ? 'Đang lưu…' : data?.mine ? 'Cập nhật xác nhận' : 'Gửi xác nhận')}
          </button>
          {data?.mine && <button onClick={() => setRemoving(true)}>{tr("Gỡ xác nhận")}</button>}
        </>}
      </fieldset>
    </dialog>}
  </section>
}

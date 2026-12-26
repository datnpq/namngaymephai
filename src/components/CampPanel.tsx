import { tr, locale } from '../i18n'
import { useEffect, useState } from 'react'
import { answers, blankReport, campKeys, campStatus, parseCamp, questions, type CampFacts, type CampReport, type CampSummary } from '../community/camping'
import { request } from '../community/api'
import { track } from '../analytics'
import type { Place } from '../types'

type Result = { facts: CampFacts; mine: CampReport | null }

export function CampPanel({ place, signedIn, signIn, update }: {
  place: Place; signedIn: boolean; signIn?: () => void
  update: (summary?: CampSummary) => void
}) {
  const [data,setData] = useState<Result>()
  const [busy,setBusy] = useState(true)
  const [message,setMessage] = useState('')
  const [editing,setEditing] = useState(false)
  const [draft,setDraft] = useState(blankReport)
  const url = '/api/camping?site=' + encodeURIComponent(place.id)
  useEffect(() => {
    const ctrl = new AbortController()
    request<Result>(url,{signal:ctrl.signal},signedIn).then(result => {
      if (!ctrl.signal.aborted) setData(result)
    })
      .catch(() => { if (!ctrl.signal.aborted) setMessage('Chưa tải được xác nhận cộng đồng.') })
      .finally(() => { if (!ctrl.signal.aborted) setBusy(false) })
    return () => ctrl.abort()
  },[url,signedIn])
  const facts = data ? data.facts[place.id] : place.campFacts
  async function save(remove = false) {
    setBusy(true)
    setMessage('')
    try {
      const result = await request<Result>(url,remove ? {method:'DELETE'} : {method:'POST',body:JSON.stringify(draft)},true)
      setData(result)
      setEditing(false)
      update(result.facts[place.id])
      setMessage(remove ? 'Đã gỡ báo cáo.' : 'Cảm ơn bạn đã góp thông tin!')
      track(remove ? 'camp_remove' : 'camp_report')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Chưa gửi được, thử lại sau.')
    } finally { setBusy(false) }
  }
  return <section className="camp-panel">
    <h3>{tr("Qua đêm được không?")}</h3>
    {place.noTent && <strong>{tr("Nguồn ghi không cho dựng lều.")}</strong>}
    {place.tags?.includes('Picnic') && <strong>{tr("Điểm picnic ban ngày, chưa có thông tin lưu trú.")}</strong>}
    <p>{tr(facts ? facts.reports + tr(' người trong 180 ngày qua · Gần nhất ') + new Date(facts.updated).toLocaleDateString(locale)
      : busy ? 'Đang tải xác nhận…' : data ? 'Chưa có xác nhận trong 180 ngày qua.' : 'Chưa rõ điều kiện tại bãi.')}</p>
    {editing ? <fieldset disabled={busy}>
      <legend>{tr("Chỉ báo điều bạn đã kiểm tra tại bãi")}</legend>
      {campKeys.map(k => <label key={k}>{tr(questions[k])}
        <select value={draft[k]} onChange={e => setDraft({...draft,[k]:e.target.value})}>
          {Object.entries(answers).filter(([v])=>v!=='ask' || !['fee','road'].includes(k)).map(([v,label])=>
            <option key={v} value={v}>{tr(label)}</option>)}
        </select>
      </label>)}
      <p>{tr("Chỉ công khai số liệu tổng hợp. Lần đầu góp được 5 điểm và huy hiệu Dân Camping.")}</p>
      <button disabled={!parseCamp(draft)} onClick={()=>save()}>{tr("Gửi xác nhận")}</button>
      <button onClick={()=>setEditing(false)}>{tr("Hủy")}</button>
      {data?.mine && <button onClick={()=>save(true)}>{tr("Gỡ báo cáo của tôi")}</button>}
    </fieldset> : <>
      {campKeys.map(k => <div className="camp-row" key={k}><span>{tr(questions[k])}</span>
        <b>{tr(campStatus(facts,k))}</b></div>)}
      <p>{tr("Ý kiến cộng đồng không thay thế sự đồng ý của chủ bãi. Ổ cắm sinh hoạt không phải trụ sạc xe.")}</p>
      {signedIn ? <button disabled={busy || !data} onClick={()=>{setDraft(data?.mine ?? blankReport); setEditing(true)}}>
        {tr(data?.mine ? 'Sửa hoặc gỡ xác nhận' : 'Tôi đã đến đây')}</button>
        : signIn && <button onClick={signIn}>{tr("Đăng nhập để xác nhận")}</button>}
    </>}
    <p role="status">{tr(message)}</p>
  </section>
}

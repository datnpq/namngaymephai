import { useEffect, useState } from 'react'
import { BadgeCheck, Store } from 'lucide-react'
import { tr } from '../i18n'
import { request } from '../community/api'
import { pilot } from '../community/pilot'
import { type Listing, type Claim, proofPage, validHours } from '../community/business'
import photos from '../data/pilot-photos.json'
import type { Place } from '../types'
import { API_BASE, CONTACT_URL } from '../platform'
import { track } from '../analytics'
import './business.css'

const endpoint = '/api/places'
const mine = () => request<Claim[]>(endpoint + '?mine=1', {}, true)
const labels = { pending:'Chờ xác minh', verified:'Chủ quán đã xác minh', rejected:'Đã đóng yêu cầu', revoked:'Đã thu hồi quyền' }

export function useListings(active: boolean) {
  const [list, setList] = useState<Listing[]>([])
  useEffect(() => {
    if (!active) return
    let stopped = false
    const refresh = () => request<Listing[]>(endpoint).then(rows => {
      if (!stopped) setList(rows)
    }).catch(() => {}) // giữ danh sách đang có khi mất mạng
    void refresh()
    window.addEventListener('focus',refresh)
    return () => { stopped = true; window.removeEventListener('focus',refresh) }
  }, [active])
  return { list, setList }
}

export function Verified() {
  return <span className="biz-tick" title={tr('Chủ quán đã xác minh')} role="img" aria-label={tr('Chủ quán đã xác minh')}>
    <BadgeCheck size={20} fill="#1365df" stroke="white" aria-hidden="true" />
  </span>
}

export function PlacePhoto({ place, cover = false }: { place: Place; cover?: boolean }) {
  const meta = pilot.get(place.id)
  const [broken, failed] = useState('')
  if (!meta) return null
  const credit = photos[meta.photo as keyof typeof photos]
  const url = place.business ? API_BASE + endpoint + '?photo=' + place.business.id : ''
  const real = url && broken !== url
  const src = real ? url : '/pilot/' + meta.photo + '.jpg'
  const label = tr(real ? 'Ảnh chủ quán' : 'Ảnh minh họa')
  return <figure className={cover ? 'biz-cover' : 'spot-art biz-thumb'}>
    <img src={src} alt={label} loading={cover ? 'eager' : 'lazy'} onError={() => failed(src)} />
    <figcaption>{cover ? label : tr(real ? 'Ảnh quán' : 'Minh họa')}
      {cover && !real && <> · <a href={credit.src} target="_blank" rel="noreferrer">{credit.author}</a>
        {' · '}<a href={credit.href} target="_blank" rel="noreferrer">{credit.license}</a></>}
      {/* Ảnh do người dùng gửi: App Store và Google Play yêu cầu có chỗ báo cáo ngay tại ảnh. */}
      {cover && real && <> · <a href={CONTACT_URL} target="_blank" rel="noreferrer">{tr('Báo ảnh sai')}</a> {tr('(mã')} {place.id})</>}
    </figcaption>
  </figure>
}

export function MyBusinesses() {
  const [items,set] = useState<Claim[]>()
  const [error,fail] = useState(false)
  return <details className="biz-mine" onToggle={e => {
    if (e.currentTarget.open) { fail(false); void mine().then(set).catch(() => fail(true)) }
  }}>
    <summary>{tr('Địa điểm của tôi')}</summary>
    {error ? tr('Không tải được yêu cầu') : !items ? '…' : !items.length ? tr('Chọn quán trong nhóm thí điểm để nhận quyền quản lý.') :
      items.map(c => <a key={c.id} href={'?mode=' + (pilot.get(c.place)?.photo.startsWith('cf') ? 'cafes' : 'food') + '&place=' + c.place}>
        {pilot.get(c.place)?.name} · {tr(labels[c.status])}</a>)}
    <div><a href="?mode=cafes&pilot=1">{tr('25 quán cà phê')}</a> · <a href="?mode=food&pilot=1">{tr('25 quán ăn')}</a></div>
  </details>
}

// Vẽ lại ảnh để loại siêu dữ liệu và giới hạn kích thước trước khi gửi.
async function resize(file: File) {
  if (file.size > 10000000 || !/^image\/(jpeg|png|webp)$/.test(file.type)) throw Error()
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const ratio = Math.min(1,960 / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.round(bitmap.width * ratio)
    canvas.height = Math.round(bitmap.height * ratio)
    if (Math.min(canvas.width,canvas.height) < 240) throw Error()
    canvas.getContext('2d')!.drawImage(bitmap,0,0,canvas.width,canvas.height)
    for (const quality of [.85,.68,.5,.35]) {
      const result = canvas.toDataURL('image/jpeg',quality).split(',')[1]
      if (result.length <= 180000) return result
    }
    throw Error()
  } finally { bitmap.close() }
}

export function BusinessPanel({place, signedIn, signIn, update}: {
  place: Place; signedIn: boolean; signIn?: () => void; update: (row: Listing) => void
}) {
  const [claim,set] = useState<Claim | null>()
  const [busy,wait] = useState(false)
  const [notice,say] = useState('')
  const [open,expand] = useState(false)
  const [photo,image] = useState('')
  const [hours,edit] = useState(place.business?.hours ?? '')
  const [proof,page] = useState('')
  const [consent,agree] = useState(false)
  const [confirmCancel,cancel] = useState(false)
  useEffect(() => {
    if (!signedIn || !open) return
    let stopped = false
    void mine().then(rows => {
      if (stopped) return
      const mineHere = rows.find(c => c.place === place.id)
      set(mineHere ?? null)
      edit(mineHere?.hours ?? '')
    }).catch(() => { if (!stopped) say('Không tải được yêu cầu') })
    return () => { stopped = true }
  }, [signedIn,open,place.id])

  async function send(action: 'claim'|'cancel'|'hours') {
    wait(true)
    say('')
    try {
      const payload = action === 'claim' ? {proof,photo,consent} : {id:claim?.id,hours}
      const rows = await request<Claim[]>(endpoint,{method:'POST', body:JSON.stringify({place:place.id,action,...payload})},true)
      const row = rows.find(c => c.place === place.id)
      if (!row) throw Error()
      set(row)
      image('')
      agree(false)
      cancel(false)
      if (row.status === 'verified') {
        update({id:row.id,place:row.place,hours:row.hours})
        say('Đã lưu giờ mở cửa')
      }
      track('business_' + action, { item_id: place.id })
    } catch (e) { say(e instanceof Error && e.message ? e.message : 'Không tải được yêu cầu') }
    finally { wait(false) }
  }

  return <section className="biz-panel">
    {place.business && <strong><Verified /> {tr(labels.verified)}</strong>}
    <button className="biz-toggle" type="button" aria-expanded={open} disabled={busy} onClick={() => {
      say(''); set(undefined); cancel(false); expand(!open)
    }}><Store size={18} />{tr(place.business ? 'Quản lý địa điểm' : 'Bạn là chủ quán? Nhận quản lý')}<span>{open ? '−' : '+'}</span></button>
    {open && <div className="biz-editor">
      {!signedIn ? signIn ? <button type="button" onClick={signIn}>{tr('Đăng nhập để xác minh')}</button> : tr('Chưa bật đăng nhập')
      : claim === undefined ? (!notice && '…')
      : claim?.status === 'pending' ? <>
        <b>{tr(labels.pending)}</b>
        <p>{tr('Đăng mã này công khai trên trang quán đã gửi và giữ đến khi được duyệt. Không gửi mật khẩu hay mã đăng nhập.')}</p>
        <code>{claim.challenge}</code>
        <p>{tr('Mở lại mục này để xem kết quả. Nhóm duyệt sẽ kiểm tra trang, địa chỉ, mã và ảnh.')}</p>
        <button type="button" disabled={busy} onClick={() => confirmCancel ? void send('cancel') : cancel(true)}>
          {tr(confirmCancel ? 'Xác nhận hủy yêu cầu' : 'Hủy yêu cầu')}</button>
      </> : claim?.status === 'verified' ? <>
        <label>{tr('Giờ mở cửa mỗi ngày')}<input value={hours} maxLength={11} placeholder="07:00–21:00"
          onChange={e => edit(e.target.value.replace('-', '–'))} /></label>
        <small>{tr('Nhập 07:00–21:00, 24/7 hoặc để trống để dùng dữ liệu bản đồ.')}</small>
        <button type="button" disabled={busy || !validHours(hours)} onClick={() => void send('hours')}>{tr('Lưu giờ mở cửa')}</button>
      </> : place.business ? <p>{tr('Địa điểm đã có chủ quản lý.')}</p> : <>
        {claim && <b>{tr(labels[claim.status])}</b>}
        <p>{tr('Gửi ảnh mặt tiền có biển hiệu và trang chính thức của đúng chi nhánh. Sau đó đăng mã xác minh trên trang đó.')}</p>
        <label>{tr('Trang công khai của quán')}<input type="url" placeholder="https://…" value={proof} onChange={e => page(e.target.value.trim())} /></label>
        {proof && !proofPage(proof) && <small>{tr('Dùng liên kết HTTPS không có phần sau dấu ? hoặc #.')}</small>}
        <label>{tr('Ảnh mặt tiền · JPG, PNG, WebP ≤ 10 MB')}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
          onChange={async e => {
            const file = e.target.files?.[0]
            image(''); say('')
            if (!file) return
            wait(true)
            try { image(await resize(file)) } catch { say('Chọn ảnh rõ hơn, cạnh ngắn tối thiểu 240 px và tối đa 10 MB.') }
            finally { wait(false) }
          }} /></label>
        {photo && <img className="biz-preview" alt={tr('Ảnh mặt tiền')} src={'data:image/jpeg;base64,'+photo} />}
        <label className="biz-check"><input type="checkbox" checked={consent} onChange={e => agree(e.target.checked)} />
          {tr('Tôi có quyền quản lý quán và cho phép công khai ảnh sau khi duyệt. Ảnh không có giấy tờ hoặc thông tin riêng tư.')}</label>
        <button type="button" disabled={busy || !consent || !photo || !proofPage(proof)} onClick={() => void send('claim')}>{tr('Gửi và nhận mã xác minh')}</button>
      </>}
      <a href={CONTACT_URL} target="_blank" rel="noreferrer">{tr('Hỗ trợ và báo nhận nhầm quán')}</a>
      {notice && <span role="status">{tr(notice)}</span>}
    </div>}
  </section>
}

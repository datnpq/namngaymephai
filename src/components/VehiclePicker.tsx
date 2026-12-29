import { tr } from '../i18n'
import { useModalFocus } from '../hooks/useModalFocus'
import { useEffect, useState } from 'react'
import { Bike, Car, Check, X } from 'lucide-react'
import { VEHICLES, isVinFastVehicle, type VehicleOption } from '../community/vehicles'
import { POINTS } from '../community/rules'

interface VehiclePickerProps {
  value: VehicleOption | null
  signedIn: boolean
  loginEnabled: boolean
  vehiclePublic: boolean
  bonusClaimed: boolean
  onSave: (id: string | null, vehiclePublic: boolean) => void
  onSignIn: () => void
  onClose: () => void
}

// Chọn "xe của tôi": để app ưu tiên đúng trạm, và để khoe trên bảng xếp hạng nếu muốn.
export function VehiclePicker(props: VehiclePickerProps) {
  const { value, signedIn, loginEnabled, vehiclePublic, bonusClaimed, onSave, onSignIn, onClose } = props
  const [picked, setPicked] = useState<string | null>(value?.id ?? null)
  const [show, setShow] = useState(vehiclePublic)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const modal = useModalFocus()
  const pickedOption = VEHICLES.find((v) => v.id === picked) ?? null
  const groups: { kind: VehicleOption['kind']; title: string }[] = [
    { kind: 'car', title: 'Ô tô điện' },
    { kind: 'bike', title: 'Xe máy điện' }
  ]

  return (
    <div ref={modal} className="cm-backdrop" role="dialog" aria-modal="true" aria-labelledby="vp-title" onClick={onClose}>
      <div className="cm-modal vp-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cm-close" aria-label={tr("Đóng")} onClick={onClose}>
          <X size={18} />
        </button>
        <div className="vp-head">
          <p className="cm-kicker">{tr("Xe của tôi")}</p>
          <h2 id="vp-title">{tr("Bạn đang chạy xe gì?")}</h2>
          <p>
            {tr(signedIn ? 'Lưu vào hồ sơ để dùng trên nhiều thiết bị. Chỉ hiện xe trên bảng xếp hạng khi bạn đồng ý.'
              : 'Chọn để lọc bản đồ. Xe chỉ lưu trên máy này, không cần đăng nhập.')}
          </p>
        </div>

        <div className="vp-body">
          {picked === 'wuling-mini' && (
            <p className="vp-effect">{tr("Mini EV dùng nguồn AC 220 V theo")} <a href="https://wuling-ev.vn/pdf/huong-dan-sac-dien-xe-mini-ev.pdf" target="_blank" rel="noreferrer">{tr("hướng dẫn của Wuling")}</a>{tr(". Trên bản đồ, chọn Lọc → Loại sạc → AC và hỏi điểm đặt về ổ cắm trước khi đi.")}</p>
          )}
          {groups.map((g) => (
            <section key={g.kind}>
              <h3>
                {g.kind === 'car' ? <Car size={14} aria-hidden="true" /> : <Bike size={14} aria-hidden="true" />} {tr(g.title)}
              </h3>
              <div className="vp-grid">
                {VEHICLES.filter((v) => v.kind === g.kind).map((v) => (
                  <button
                    type="button"
                    key={v.id}
                    className="vp-option"
                    aria-pressed={picked === v.id}
                    onClick={() => { setPicked(v.id); if (v.id !== value?.id) setShow(false) }}
                  >
                    {picked === v.id && <Check size={13} aria-hidden="true" />}
                    {tr(v.label)}
                  </button>
                ))}
              </div>
            </section>
          ))}

          {pickedOption && (
            <p className="vp-effect">
              {tr(isVinFastVehicle(pickedOption)
                ? 'Bản đồ hiện tất cả trạm, VinFast lẫn các mạng khác.'
                : 'Mặc định xem trạm ngoài VinFast. Lọc theo mạng chưa xác nhận được cổng sạc có hợp xe bạn hay không.')}
            </p>
          )}

          {signedIn ? (
            <label className="vp-public">
              <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
              {tr("Hiện dòng xe cạnh tên tôi trên bảng xếp hạng (tùy chọn)")}
            </label>
          ) : loginEnabled ? (
            <button type="button" className="vp-login" onClick={onSignIn}>
              {tr("Đăng nhập để nhận +")}{POINTS.vehicle} {tr("điểm và huy hiệu Chính chủ")}
            </button>
          ) : null}
          {signedIn && !bonusClaimed && (
            <p className="vp-bonus">{tr("Khai báo lần đầu: +")}{POINTS.vehicle} {tr("điểm và huy hiệu Chính chủ.")}</p>
          )}
          <p className="vp-privacy">{tr("Không cần biển số hay số khung.")} {tr(signedIn && 'Hãng xe được tính vào thống kê chung của cộng đồng khi có ít nhất 5 thành viên chia sẻ. ')}{tr("Bạn có thể bỏ chọn xe bất cứ lúc nào.")}</p>
        </div>

        <div className="vp-actions">
          {value && (
            <button type="button" className="vp-clear" onClick={() => onSave(null, false)}>
              {tr("Bỏ chọn xe")}
            </button>
          )}
          <button type="button" className="community-cta" disabled={!picked} onClick={() => onSave(picked, show)}>
            {tr(signedIn ? 'Lưu vào hồ sơ' : 'Lưu trên máy')}
          </button>
        </div>
      </div>
    </div>
  )
}

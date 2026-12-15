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
  othersCount: number
  onSave: (id: string | null, vehiclePublic: boolean) => void
  onSignIn: () => void
  onClose: () => void
}

// Chọn "xe của tôi": để app ưu tiên đúng trạm, và để khoe trên bảng xếp hạng nếu muốn.
export function VehiclePicker(props: VehiclePickerProps) {
  const { value, signedIn, loginEnabled, vehiclePublic, bonusClaimed, othersCount, onSave, onSignIn, onClose } = props
  const [picked, setPicked] = useState<string | null>(value?.id ?? null)
  const [show, setShow] = useState(vehiclePublic)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const pickedOption = VEHICLES.find((v) => v.id === picked) ?? null
  const groups: { kind: VehicleOption['kind']; title: string }[] = [
    { kind: 'car', title: 'Ô tô điện' },
    { kind: 'bike', title: 'Xe máy điện' }
  ]

  return (
    <div className="cm-backdrop" role="dialog" aria-modal="true" aria-labelledby="vp-title" onClick={onClose}>
      <div className="cm-modal vp-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cm-close" aria-label="Đóng" onClick={onClose}>
          <X size={18} />
        </button>
        <div className="vp-head">
          <p className="cm-kicker">Xe của tôi</p>
          <h2 id="vp-title">Bạn đang chạy xe gì?</h2>
          <p>
            App sẽ ưu tiên trạm hợp với xe bạn. Đi Wuling, BYD, MG…? Mình gom sẵn {othersCount.toLocaleString('vi-VN')} trạm
            của các mạng ngoài VinFast, khỏi lạc giữa rừng pin VinFast.
          </p>
        </div>

        <div className="vp-body">
          {groups.map((g) => (
            <section key={g.kind}>
              <h3>
                {g.kind === 'car' ? <Car size={14} aria-hidden="true" /> : <Bike size={14} aria-hidden="true" />} {g.title}
              </h3>
              <div className="vp-grid">
                {VEHICLES.filter((v) => v.kind === g.kind).map((v) => (
                  <button
                    type="button"
                    key={v.id}
                    className="vp-option"
                    aria-pressed={picked === v.id}
                    onClick={() => setPicked(v.id)}
                  >
                    {picked === v.id && <Check size={13} aria-hidden="true" />}
                    {v.label}
                  </button>
                ))}
              </div>
            </section>
          ))}

          {pickedOption && (
            <p className="vp-effect">
              {isVinFastVehicle(pickedOption)
                ? 'Bản đồ hiện tất cả trạm, VinFast lẫn các mạng khác.'
                : 'Bản đồ sẽ mặc định chỉ hiện trạm ngoài VinFast. Muốn xem lại VinFast thì bấm "Tất cả" ở đầu danh sách.'}
            </p>
          )}

          {signedIn ? (
            <label className="vp-public">
              <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
              Hiện dòng xe cạnh tên tôi trên bảng xếp hạng
            </label>
          ) : loginEnabled ? (
            <button type="button" className="vp-login" onClick={onSignIn}>
              Đăng nhập để nhận +{POINTS.vehicle} điểm và huy hiệu Chính chủ
            </button>
          ) : null}
          {signedIn && !bonusClaimed && (
            <p className="vp-bonus">Khai báo lần đầu: +{POINTS.vehicle} điểm và huy hiệu Chính chủ.</p>
          )}
          <p className="vp-privacy">Chỉ lưu dòng xe, không lưu biển số hay thông tin cá nhân.</p>
        </div>

        <div className="vp-actions">
          {value && (
            <button type="button" className="vp-clear" onClick={() => onSave(null, false)}>
              Bỏ chọn xe
            </button>
          )}
          <button type="button" className="community-cta" disabled={!picked} onClick={() => onSave(picked, show)}>
            Lưu xe của tôi
          </button>
        </div>
      </div>
    </div>
  )
}

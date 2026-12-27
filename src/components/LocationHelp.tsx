import { tr } from '../i18n'
import { useEffect, useRef } from 'react'
import { LocateFixed, MapPinOff, Search, Settings, X } from 'lucide-react'
import { isNative, nativePlatform } from '../platform'
import { nativeApi } from '../native/bridge'
import type { LocationProblem } from '../utils/locationProblem'

interface Props {
  problem: LocationProblem
  locating: boolean
  onRetry: () => void
  /** Không muốn bật vị trí: tìm theo địa chỉ, khu vực. */
  onSearch: () => void
  onClose: () => void
}

const TITLES: Record<LocationProblem, string> = {
  declined: 'Cho phép vị trí để tìm quanh bạn',
  denied: 'Bật quyền vị trí để tìm quanh bạn',
  off: 'Máy đang tắt định vị',
  timeout: 'Chưa bắt được vị trí',
  failed: 'Chưa lấy được vị trí'
}

function steps(problem: LocationProblem): string[] {
  if (problem === 'declined') return ['Bấm "Cho phép vị trí", rồi chọn cho phép khi máy hỏi.']
  if (problem === 'timeout' || problem === 'failed') return ['Ra chỗ thoáng hơn hoặc kiểm tra GPS, rồi thử lại.']
  if (problem === 'off') {
    return nativePlatform === 'ios'
      ? ['Mở Cài đặt của iPhone › Quyền riêng tư & Bảo mật.', 'Bật Dịch vụ định vị, rồi quay lại đây.']
      : ['Bật Vị trí (GPS) trong Cài đặt của máy, rồi quay lại đây.']
  }
  if (!isNative) return ['Bấm biểu tượng cạnh địa chỉ trang web, mở phần quyền và cho phép Vị trí.', 'Quay lại đây rồi bấm Thử lại.']
  return nativePlatform === 'ios'
    ? ['Bấm Mở Cài đặt, chọn Vị trí.', 'Chọn "Khi dùng ứng dụng", rồi quay lại đây.']
    : ['Bấm Mở Cài đặt, chọn Quyền › Vị trí.', 'Chọn "Chỉ cho phép khi dùng ứng dụng", rồi quay lại đây.']
}

export function LocationHelp({ problem, locating, onRetry, onSearch, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const retry = useRef(onRetry)
  retry.current = onRetry
  useEffect(() => {
    const el = dialog.current
    if (el && !el.open) el.showModal()
  }, [])

  // Bật quyền xong quay lại app thì chạy tiếp luôn, không bắt bấm lần nữa.
  useEffect(() => {
    if (!isNative || (problem !== 'denied' && problem !== 'off')) return
    const onReturn = async () => {
      if (document.hidden) return
      const native = await nativeApi()
      if (await native?.locationReady()) retry.current()
    }
    document.addEventListener('visibilitychange', onReturn)
    return () => document.removeEventListener('visibilitychange', onReturn)
  }, [problem])

  // iOS không cho app mở thẳng trang định vị chung, nên khi máy tắt định vị thì chỉ hướng dẫn.
  const settings = isNative && (problem === 'denied' || (problem === 'off' && nativePlatform === 'android'))
  return (
    <dialog ref={dialog} className="loc-help" aria-labelledby="loc-help-title" onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close() }}>
      <div className="loc-help__body">
        <button type="button" className="loc-help__close" aria-label={tr('Đóng')} onClick={() => dialog.current?.close()}><X size={20} /></button>
        <MapPinOff size={30} aria-hidden="true" />
        <h2 id="loc-help-title">{tr(TITLES[problem])}</h2>
        <ol>{steps(problem).map((s) => <li key={s}>{tr(s)}</li>)}</ol>
        <p>{tr('App dùng vị trí để tìm quanh bạn, chỉ đường và ghim trạm bạn báo.')}</p>
        {settings && (
          <button type="button" className="loc-help__main"
            onClick={() => void nativeApi().then((n) => n?.openSettings(problem === 'off' ? 'location' : 'app'))}>
            <Settings size={18} aria-hidden="true" /> {tr('Mở Cài đặt')}
          </button>
        )}
        <button type="button" className={settings ? '' : 'loc-help__main'} disabled={locating} onClick={onRetry}>
          <LocateFixed size={18} aria-hidden="true" />
          {tr(locating ? 'Đang định vị…' : problem === 'declined' ? 'Cho phép vị trí' : 'Thử lại')}
        </button>
        <button type="button" onClick={() => { dialog.current?.close(); onSearch() }}>
          <Search size={18} aria-hidden="true" /> {tr('Tìm theo khu vực')}
        </button>
      </div>
    </dialog>
  )
}

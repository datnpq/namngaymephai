import { language, tr } from '../../i18n'
import { LanguageButton } from '../../i18n/LanguageButton'
import { Car, ChevronRight, FileText, LogIn, Palette, Shield, Smartphone, Sparkles, UserRound } from 'lucide-react'
import type { AuthUser } from '../../firebase'
import { release, showRelease } from '../../release'
import { WEB_ORIGIN } from '../../platform'

interface Props {
  user: AuthUser | null
  loginEnabled: boolean
  signInBusy: boolean
  vehicleLabel: string | null
  tumlum: boolean
  onSignIn: () => void
  onOpenProfile: () => void
  onPickVehicle: () => void
  onToggleTheme: () => void
  /** Không truyền thì ẩn (app iOS không có danh mục ứng dụng). */
  onOpenApps?: () => void
}

/** Tab "Tôi": tài khoản, xe và các cài đặt trước đây nằm lẫn trong hộp bộ lọc. */
export function MePage(props: Props) {
  const { user, loginEnabled, signInBusy, vehicleLabel, tumlum } = props
  return (
    <section className="m-me" aria-labelledby="me-title">
      <h2 id="me-title">{tr('Tôi')}</h2>
      {loginEnabled && (user ? (
        <button type="button" className="m-me__account" onClick={props.onOpenProfile}>
          {user.photoUrl ? <img src={user.photoUrl} alt="" referrerPolicy="no-referrer" /> : <UserRound size={26} aria-hidden="true" />}
          <span><strong>{user.name}</strong><small>{tr('Điểm, huy hiệu và bảng xếp hạng')}</small></span>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      ) : (
        <button type="button" className="m-me__account" disabled={signInBusy} onClick={props.onSignIn}>
          <LogIn size={24} aria-hidden="true" />
          <span><strong>{tr('Đăng nhập')}</strong><small>{tr('Đồng bộ trạm đã lưu và tích điểm cộng đồng')}</small></span>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      ))}
      <div className="m-me__list">
        <button type="button" onClick={props.onPickVehicle}>
          <Car size={20} aria-hidden="true" /><span>{tr('Xe của tôi')}</span>
          <small>{tr(vehicleLabel ?? 'Chọn xe')}</small><ChevronRight size={18} aria-hidden="true" />
        </button>
        {props.onOpenApps && (
          <button type="button" onClick={props.onOpenApps}>
            <Smartphone size={20} aria-hidden="true" /><span>{tr('Danh mục ứng dụng sạc')}</span><ChevronRight size={18} aria-hidden="true" />
          </button>
        )}
        <button type="button" aria-pressed={tumlum} onClick={props.onToggleTheme}>
          <Palette size={20} aria-hidden="true" /><span>{tr('Giao diện')}</span><small>{tumlum ? 'TùmLum' : tr('Cổ điển')}</small>
        </button>
        <div className="m-me__row">
          <span className="m-me__lang" aria-hidden="true">Aa</span>
          <span>{tr('Ngôn ngữ')}</span><small>{language === 'en' ? 'English' : 'Tiếng Việt'}</small><LanguageButton />
        </div>
      </div>
      <div className="m-me__list">
        <button type="button" onClick={showRelease}>
          <Sparkles size={20} aria-hidden="true" /><span>{tr('Có gì mới?')}</span><small>{release}</small><ChevronRight size={18} aria-hidden="true" />
        </button>
        <a href={`${WEB_ORIGIN}/chinh-sach-bao-mat/`} target="_blank" rel="noopener">
          <Shield size={20} aria-hidden="true" /><span>{tr('Chính sách bảo mật')}</span><ChevronRight size={18} aria-hidden="true" />
        </a>
        <a href={`${WEB_ORIGIN}/dieu-khoan/`} target="_blank" rel="noopener">
          <FileText size={20} aria-hidden="true" /><span>{tr('Điều khoản')}</span><ChevronRight size={18} aria-hidden="true" />
        </a>
      </div>
    </section>
  )
}

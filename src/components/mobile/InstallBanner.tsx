import { language, tr } from '../../i18n'
import { useEffect, useState } from 'react'
import { useModalFocus } from '../../hooks/useModalFocus'
import { Check, Copy, Download, ExternalLink, MoreVertical, Share, Smartphone, X } from 'lucide-react'
import type { InstallPlatform } from '../../utils/pwa'

interface InstallBannerProps {
  platform: InstallPlatform
  canNativePrompt: boolean
  onInstall: () => void
  onDismiss: () => void
}

export function InstallBanner({
  platform,
  canNativePrompt,
  onInstall,
  onDismiss
}: InstallBannerProps) {
  const title =
    platform === 'in-app'
      ? 'Mở bằng Safari / Chrome'
      : 'Lưu thành App trên điện thoại'

  const subtitle =
    platform === 'in-app'
      ? 'Định vị chuẩn & lưu icon ra màn hình chính'
      : 'Mở 1 chạm, xem trạm cả khi mất sóng'

  const cta = canNativePrompt ? 'Cài đặt' : 'Cách lưu'

  return (
    <div className="install-banner" role="region" aria-label={tr("Lưu ứng dụng về điện thoại")}>
      <div className="install-banner__icon" aria-hidden="true">
        <Smartphone size={18} strokeWidth={2.2} />
      </div>
      <div className="install-banner__text">
        <strong>{tr(title)}</strong>
        <span>{tr(subtitle)}</span>
      </div>
      <button type="button" className="install-banner__cta" onClick={onInstall}>
        <Download size={13} strokeWidth={2.4} aria-hidden="true" />
        <span>{tr(cta)}</span>
      </button>
      <button
        type="button"
        className="install-banner__close"
        onClick={onDismiss}
        aria-label={tr("Ẩn gợi ý cài đặt")}
      >
        <X size={15} strokeWidth={2.3} aria-hidden="true" />
      </button>
    </div>
  )
}

interface InstallGuideModalProps {
  platform: InstallPlatform
  onClose: () => void
}

export function InstallGuideModal({ platform, onClose }: InstallGuideModalProps) {
  const [copied, setCopied] = useState(false)
  const modal = useModalFocus()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const appUrl = `${window.location.origin}/app/${language === 'en' ? '?lang=en' : ''}`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(appUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt(tr('Sao chép liên kết:'), appUrl)
    }
  }

  return (
    <div
      ref={modal}
      className="install-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-guide-title"
      onClick={onClose}
    >
      <div className="install-modal" onClick={(e) => e.stopPropagation()}>
        <div className="install-modal__head">
          <h2 id="install-guide-title">{tr("Lưu Nằm Ngay Mé Phải như App")}</h2>
          <button
            type="button"
            className="install-modal__close"
            onClick={onClose}
            aria-label={tr("Đóng hướng dẫn")}
          >
            <X size={18} strokeWidth={2.3} aria-hidden="true" />
          </button>
        </div>

        {platform === 'in-app' ? (
          <div className="install-modal__body">
            <p className="install-modal__intro">
              {tr("Bạn đang mở link trong trình duyệt của ứng dụng (Zalo / Facebook / TikTok). Hãy mở bằng trình duyệt ngoài để lưu icon và định vị GPS mượt hơn:")}
            </p>
            <ol className="install-steps">
              <li>
                <span className="install-steps__badge">1</span>
                <span>
                  {tr("Bấm nút menu")} <MoreVertical size={14} className="inline-icon" aria-hidden="true" /> {tr("(góc trên hoặc góc dưới màn hình) rồi chọn")}{' '}
                  <strong>{tr("Mở bằng Safari / Chrome")}</strong> <ExternalLink size={13} className="inline-icon" aria-hidden="true" />.
                </span>
              </li>
              <li>
                <span className="install-steps__badge">2</span>
                <span>
                  {tr("Sau khi mở ở Safari/Chrome, bấm")} <strong>{tr("Lưu app")}</strong> {tr("hoặc")} <strong>{tr("Thêm vào màn hình chính")}</strong>.
                </span>
              </li>
            </ol>
            <button type="button" className="install-modal__copy" onClick={handleCopy}>
              {copied ? <Check size={15} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={15} strokeWidth={2.2} aria-hidden="true" />}
              <span>{tr(copied ? 'Đã chép link /app/' : 'Chép link để dán vào Safari / Chrome')}</span>
            </button>
          </div>
        ) : platform === 'ios-safari' ? (
          <div className="install-modal__body">
            <p className="install-modal__intro">{tr("Chỉ mất 5 giây để lưu icon Mé Phải EV lên màn hình chính iPhone:")}</p>
            <ol className="install-steps">
              <li>
                <span className="install-steps__badge">1</span>
                <span>
                  {tr("Bấm nút")} <strong>{tr("Chia sẻ")}</strong> <Share size={14} className="inline-icon" aria-hidden="true" /> {tr("ở thanh công cụ phía dưới Safari.")}
                </span>
              </li>
              <li>
                <span className="install-steps__badge">2</span>
                <span>
                  {tr("Cuộn xuống chọn")} <strong>{tr("Thêm vào MH chính")}</strong> (<em>Add to Home Screen</em>).
                </span>
              </li>
              <li>
                <span className="install-steps__badge">3</span>
                <span>
                  {tr("Bấm")} <strong>{tr("Thêm")}</strong> {tr("ở góc trên phải — xong! Lần sau mở 1 chạm như app thật.")}
                </span>
              </li>
            </ol>
          </div>
        ) : (
          <div className="install-modal__body">
            <p className="install-modal__intro">{tr("Lưu nhanh bản đồ trạm sạc về màn hình chính điện thoại:")}</p>
            <ol className="install-steps">
              <li>
                <span className="install-steps__badge">1</span>
                <span>
                  {tr("Bấm nút menu")} <MoreVertical size={14} className="inline-icon" aria-hidden="true" /> {tr("góc trên phải trình duyệt (Chrome / Edge / Samsung Internet).")}
                </span>
              </li>
              <li>
                <span className="install-steps__badge">2</span>
                <span>
                  {tr("Chọn")} <strong>{tr("Cài đặt ứng dụng")}</strong> {tr("hoặc")} <strong>{tr("Thêm vào màn hình chính")}</strong>.
                </span>
              </li>
            </ol>
          </div>
        )}
      </div>
    </div>
  )
}

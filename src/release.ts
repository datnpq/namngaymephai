import { localizeStatic } from './i18n'
import { version } from '../package.json'
import './styles/release.css'

export const release = 'v' + version

export function showRelease() {
  const dialog = document.createElement('dialog')
  dialog.className = 'release-dialog'
  dialog.setAttribute('aria-labelledby', 'release-title')
  dialog.innerHTML = `
    <form method="dialog">
      <header><span>${release}</span><button aria-label="Đóng" autofocus>×</button></header>
      <h2 id="release-title">Địa điểm của tôi</h2>
      <p>Thí điểm tại 50 quán gần trạm sạc ở TP.HCM.</p>
      <ul>
        <li><b>Khám phá quán</b><a href="/app/?mode=cafes&pilot=1">25 quán cà phê</a> · <a href="/app/?mode=food&pilot=1">25 quán ăn</a></li>
        <li><b>Nhận quyền quản lý</b>Gửi ảnh mặt tiền và đăng mã xác minh trên trang chính thức của quán.</li>
        <li><b>Tick xanh</b>Chỉ hiện sau khi duyệt. Chủ quán có thể cập nhật giờ mở cửa.</li>
      </ul>
      <p class="release-note">Công suất trên bản đồ là thông tin tham khảo. Kiểm tra quyền vào và loại cổng sạc trước khi đi.</p>
      <p class="release-legal"><a href="https://namngaymephai.com/chinh-sach-bao-mat/" target="_blank" rel="noopener">Chính sách bảo mật</a> · <a href="https://namngaymephai.com/dieu-khoan/" target="_blank" rel="noopener">Điều khoản</a></p>
      <button class="release-done">Đã hiểu</button>
    </form>`
  localizeStatic(dialog)
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close() })
  dialog.addEventListener('close', () => dialog.remove(), { once: true })
  document.body.append(dialog)
  dialog.showModal()
}

const footerButton = document.querySelector<HTMLButtonElement>('footer .release-link')
if (footerButton) {
  footerButton.textContent = release
  footerButton.addEventListener('click', showRelease)
}

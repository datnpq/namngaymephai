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
      <h2 id="release-title">Đi đâu ngủ đó</h2>
      <p>Chọn bãi, xem tiện ích và tính pin cho sáng hôm sau.</p>
      <ul>
        <li><b>Camping</b>Lọc bãi theo tỉnh, chỗ đậu xe, nhà vệ sinh và trạm sạc gần đó. Điểm picnic được ghi riêng.</li>
        <li><b>Cộng đồng xác nhận</b>Góp thông tin về đỗ xe, ngủ trong xe và dựng lều. Hỏi chủ bãi trước khi đi.</li>
        <li><b>Đi qua bãi</b>Tính lại hai chặng và tự chọn mức pin dùng qua đêm.</li>
        <li><b>Tìm trạm hợp xe</b>Lọc theo loại xe, mạng sạc hoặc đối tác VETC. Thu gọn bộ lọc để xem thêm trạm.</li>
        <li><b>Lên lịch trình theo pin</b>Chọn ô tô và nhập mức pin để ước tính điểm dừng sạc. Thử tuyến TP.HCM → Đà Lạt ngay trong mục Lịch trình.</li>
        <li><b>Nghỉ chân dọc đường</b>Tìm quán ăn trên tuyến hoặc ghé quán cà phê gần trạm.</li>
        <li><b>Giữ lại trạm yêu thích</b>Bấm trái tim để lưu trạm. Đăng nhập Google để đồng bộ giữa các thiết bị.</li>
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

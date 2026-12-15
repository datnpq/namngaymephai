import { version } from '../package.json'
import './styles/release.css'

export const release = 'v' + version
export const availabilityNote = 'Trạm có chỗ sạc khi được ghi nhận. Hiện tại có thể đã hết chỗ.'

export function showRelease() {
  const dialog = document.createElement('dialog')
  dialog.className = 'release-dialog'
  dialog.setAttribute('aria-labelledby', 'release-title')
  dialog.innerHTML = `
    <form method="dialog">
      <header><span>${release}</span><button aria-label="Đóng" autofocus>×</button></header>
      <h2 id="release-title">Có gì mới?</h2>
      <p>Nằm Ngay Mé Phải có diện mạo mới lấy cảm hứng từ TùmLum.</p>
      <ul>
        <li><b>Tìm trạm hợp xe</b>Lọc theo loại xe, mạng sạc hoặc đối tác VETC. Thu gọn bộ lọc để xem thêm trạm.</li>
        <li><b>Lên lịch trình theo pin</b>Chọn ô tô và nhập mức pin để ước tính điểm dừng sạc. Thử tuyến TP.HCM → Đà Lạt ngay trong mục Lịch trình.</li>
        <li><b>Nghỉ chân dọc đường</b>Tìm quán ăn trên tuyến hoặc ghé quán cà phê gần trạm.</li>
        <li><b>Giữ lại trạm yêu thích</b>Bấm trái tim để lưu trạm. Đăng nhập Google để đồng bộ giữa các thiết bị.</li>
      </ul>
      <p class="release-note">“Trống lúc ghi nhận” nghĩa là trạm có chỗ sạc lúc lấy dữ liệu. Hãy kiểm tra lại trên ứng dụng của nhà vận hành trước khi đi.</p>
      <button class="release-done">Đã hiểu</button>
    </form>`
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

// Sau `vite build --mode native`: Capacitor cần index.html ở gốc webDir, còn app nằm ở app/index.html.
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { STAMP_FILE, STAMP_NAMES, stampOf } from './lib/data-stamp.mjs'

const dir = 'dist-native'
if (!existsSync(`${dir}/app/index.html`)) throw new Error('Chưa có dist-native/app/index.html, chạy build native trước')
rmSync(`${dir}/index.html`, { force: true })
renameSync(`${dir}/app/index.html`, `${dir}/index.html`)
rmSync(`${dir}/app`, { recursive: true, force: true })
// File chỉ dành cho web.
for (const f of ['_headers', '_redirects', '_routes.json', 'sitemap.xml', 'robots.txt', 'og-mephai.png']) rmSync(`${dir}/${f}`, { force: true })
// Trang pháp lý và trang xóa tài khoản chỉ có trên web; app mở chúng ở namngaymephai.com.
for (const d of ['chinh-sach-bao-mat', 'dieu-khoan', 'xoa-tai-khoan']) rmSync(`${dir}/${d}`, { recursive: true, force: true })

// Tem dữ liệu đóng gói, lấy từ chính các file vừa chép vào dist-native nên không lệch với gói app.
// Thiếu tem thì app vẫn chạy (tự đọc file đóng gói như trước), nên file nào không đọc được chỉ bị bỏ qua.
const stamp = {}
for (const name of STAMP_NAMES) {
  const file = `${dir}/data/${name}.json`
  const entry = existsSync(file) ? stampOf(readFileSync(file, 'utf8')) : null
  if (entry) stamp[name] = entry
  else console.warn(`Không lấy được tem cho data/${name}.json`)
}
rmSync(`${dir}/data/${STAMP_FILE}`, { force: true })
if (Object.keys(stamp).length) writeFileSync(`${dir}/data/${STAMP_FILE}`, JSON.stringify(stamp) + '\n')
console.log('dist-native sẵn sàng cho Capacitor')

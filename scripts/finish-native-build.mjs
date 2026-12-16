// Sau `vite build --mode native`: Capacitor cần index.html ở gốc webDir, còn app nằm ở app/index.html.
import { existsSync, renameSync, rmSync } from 'node:fs'

const dir = 'dist-native'
if (!existsSync(`${dir}/app/index.html`)) throw new Error('Chưa có dist-native/app/index.html, chạy build native trước')
rmSync(`${dir}/index.html`, { force: true })
renameSync(`${dir}/app/index.html`, `${dir}/index.html`)
rmSync(`${dir}/app`, { recursive: true, force: true })
// File chỉ dành cho web.
for (const f of ['_headers', '_redirects', '_routes.json', 'sitemap.xml', 'robots.txt', 'og-mephai.png']) rmSync(`${dir}/${f}`, { force: true })
// Trang pháp lý và trang xóa tài khoản chỉ có trên web; app mở chúng ở namngaymephai.com.
for (const d of ['chinh-sach-bao-mat', 'dieu-khoan', 'xoa-tai-khoan']) rmSync(`${dir}/${d}`, { recursive: true, force: true })
console.log('dist-native sẵn sàng cho Capacitor')

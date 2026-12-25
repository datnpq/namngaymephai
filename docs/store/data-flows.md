# Dòng dữ liệu của app (rút từ mã nguồn)

Đây là gốc của trang chính sách bảo mật, form Data safety và nhãn quyền riêng tư App Store. Mỗi dòng có ghi file để kiểm lại.

Bản web và app iOS/Android chạy cùng một mã (`src/`), nên bảng này áp dụng cho cả ba. App gọi API ở `https://namngaymephai.com/api/*` (`src/platform.ts`).

## Bảng dòng dữ liệu

| # | Dữ liệu | Khi nào | Đi tới đâu | Gắn với tài khoản? | Để làm gì | Bắt buộc? |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Email, tên hiển thị, URL ảnh đại diện Google, Firebase UID | Đăng nhập Google (`src/firebase.ts` → `signInWithGoogle`) | Firebase Authentication (Google) | Có | Tài khoản | Tuỳ chọn. Nút chỉ hiện khi `VITE_ENABLE_LOGIN=1` |
| 2 | Địa chỉ IP, user agent lúc đăng nhập | Đăng nhập | Firebase Authentication tự ghi (theo tài liệu Firebase) | Có | Chống lạm dụng | Đi kèm đăng nhập |
| 3 | Danh sách mã trạm đã lưu, `updatedAt` | Đã đăng nhập và lưu trạm (`saveCloudSaved`) | Cloud Firestore `users/{uid}` | Có | Đồng bộ giữa các máy | Tuỳ chọn |
| 4 | Firebase ID token (chứa UID, tên, email, URL ảnh đại diện; máy chủ không lưu token) | Mỗi lần gọi `/api/me`, `/api/reports` | Cloudflare Pages Functions. Máy chủ chỉ lấy `sub` và `name` (`server/lib.ts`) | Có | Xác thực | Đi kèm Community |
| 5 | Hồ sơ Community: UID, tên hiển thị, điểm, các bộ đếm, `day_key`, `created_at` | Lần đầu gọi `/api/me` (`ensureUser`) | Cloudflare D1, bảng `users` | Có | Community, bảng xếp hạng | Tuỳ chọn |
| 6 | Báo cáo trạm: UID, mã trạm, số trụ, kW tối đa, AC/DC, thời điểm | Gửi báo cáo (`POST /api/reports`) | Cloudflare D1, bảng `reports`; số gộp sang `station_facts` (không có UID) | Có (bảng `reports`) | Bổ sung dữ liệu trạm | Tuỳ chọn |
| 6b | Trạm mới tự báo: UID, điểm ghim (có thể là vị trí hiện tại nếu người dùng bấm “Dùng vị trí của tôi”), tên trạm, mạng, địa chỉ, số trụ, kW, AC/DC, ghi chú cho người duyệt, thời điểm | Bấm gửi trong “Báo trạm mới” (`POST /api/submissions`) | Cloudflare D1, bảng `station_submissions`, `station_submission_confirmations`. Chỉ công khai sau khi duyệt, không kèm UID và ghi chú | Có, tới khi xoá tài khoản | Bổ sung trạm còn thiếu | Tuỳ chọn |
| 6c | Báo cáo tên hiển thị: UID người báo, UID người bị báo, tên lúc đó, thời điểm | Bấm lá cờ cạnh tên (`POST /api/name-reports`) | Cloudflare D1, bảng `name_reports`. Không công khai; xoá khi một trong hai tài khoản bị xoá | Có | Kiểm duyệt | Tuỳ chọn |
| 7 | Xe của tôi: mã dòng xe, cờ hiện công khai | Chọn xe khi đã đăng nhập (`PATCH /api/me`) | Cloudflare D1, bảng `users` | Có | Lọc trạm, thống kê hãng xe | Tuỳ chọn |
| 8 | Toạ độ GPS chính xác | Bấm “Gần tôi”, “Vị trí của tôi”, xem đường đi, mở bằng `?nearme=1` (`useGeolocation`) | Ở trong bộ nhớ app để tính khoảng cách. **Không** gửi về máy chủ của mình (trừ điểm ghim người dùng tự gửi, dòng 6b), không lưu vào localStorage | Không | Sắp xếp theo khoảng cách | Tuỳ chọn |
| 9 | Toạ độ điểm đi (có thể là GPS) và điểm đến | Xem đường đi tới trạm, lập lịch trình (`fetchBestRoute`) | Goong `rsapi.goong.io/v2/direction`, nếu lỗi hoặc thiếu khoá thì Vietmap `maps.vietmap.vn/api` | Không | Tính tuyến | Tuỳ chọn |
| 10 | Chữ gõ trong ô tìm kiếm (từ 3 ký tự) kèm toạ độ `focus` (GPS hoặc điểm mốc, nếu có) | App gợi ý địa chỉ khi không có trạm khớp, hoặc người dùng bấm tìm địa chỉ (`AddressSuggest.tsx`) | Goong autocomplete, hoặc Vietmap | Không | Gợi ý địa chỉ | Tuỳ chọn |
| 11 | Sự kiện GA4 (xem danh sách bên dưới) | Bản production, khi Analytics được hỗ trợ (`initAnalytics`) | Google Analytics 4 qua Firebase JS SDK | Không. Mã không gọi `setUserId` hay `setUserProperties` | Thống kê sử dụng | Tự động |
| 12 | Thông tin thiết bị, trình duyệt, khu vực cỡ thành phố suy từ IP, mã phiên bản cài (client ID) | Cùng lúc với dòng 11 | Google Analytics 4 tự ghi | Không (gắn với mã ngẫu nhiên) | Thống kê sử dụng | Tự động |
| 13 | Địa chỉ IP, vùng bản đồ đang xem | Tải bản đồ nền | OpenFreeMap (mặc định), Esri (vệ tinh), Vietmap, Goong (khi chọn kiểu đó) | Không | Hiển thị bản đồ | Cần để có bản đồ |
| 14 | Địa chỉ IP | Tải phông chữ | Google Fonts (`app/index.html`, `index.html`, hai trang pháp lý) | Không | Phông chữ | Tự động |
| 15 | Địa chỉ IP, nhật ký truy cập | Mọi yêu cầu tới website và API | Cloudflare | Không | Phục vụ trang | Tự động |
| 16 | Toạ độ trạm; với lịch trình có thêm điểm đi, điểm đến | Người dùng bấm mở chỉ đường (`directions.ts`, `trip.ts` → `tripUrl`) | Google Maps, qua liên kết | Theo tài khoản Google của người dùng | Chỉ đường | Người dùng chủ động |
| 17 | Trạm đã lưu, xe đã chọn, giao diện, cờ đã tắt lời nhắc, cờ đã đăng nhập | Khi dùng | localStorage trên máy (`nnmp.*`, `mephai_install_dismissed_at`) | Không rời máy | Ghi nhớ lựa chọn | Tự động |

## Sự kiện GA4 gửi đi (`track()` trong `src/`)

| Sự kiện | Tham số |
| --- | --- |
| `screen_view` | `screen_name` (stations, cafes, food) |
| `select_content` | `content_type`, `item_id` (mã trạm hoặc quán) |
| `search` | `search_term` (50 ký tự đầu của ô tìm kiếm), `screen_name` |
| `near_me` | `radius_km` |
| `route_preview` | `item_id` |
| `trip_open` | không có |
| `trip_planned` | `distance_km` (làm tròn) |
| `share` | `content_type`, `item_id`, `method` |
| `save_station`, `unsave_station` | `item_id` |
| `community_report` | `item_id`, `confirmed`, `points` |
| `station_submit_open` | `entry_type` (list, empty, profile) |
| `station_submit_existing` | không có |
| `station_submit` | `outcome` (created, confirmed) |
| `name_report` | không có |
| `login` | `method: 'Google'` |
| `logout` | không có |
| `get_directions` | `link_text` (40 ký tự đầu của chữ trên nút) |
| `click_outbound` | `link_domain` |

Không có sự kiện nào mang email, UID hay toạ độ người dùng. Lưu ý `search_term` có thể chứa địa chỉ do người dùng gõ. `AGENTS.md` chưa liệt kê `unsave_station` và `community_report`.

## Thông tin công khai

- Bảng xếp hạng (`GET /api/leaderboard`): tên hiển thị, điểm, cấp bậc, số lần góp của 20 người đứng đầu. Dòng xe chỉ hiện khi `vehicle_public = 1`.
- Tên hiển thị mặc định là **từ cuối trong tên Google** (`defaultNickname`). Người dùng đổi được. `cleanNickname` giới hạn 2–24 ký tự và lọc từ tục, mạo danh, liên kết, số điện thoại. Mỗi dòng kèm một mã ngẫu nhiên (`public_id`) để báo cáo tên, không suy ra được UID.
- `GET /api/facts` và `/api/stations/[id]`: số trụ, kW, AC/DC, đã xác nhận hay chưa. Không có UID hay tên.
- `GET /api/community-stations`: trạm thành viên báo đã được duyệt (tên, mạng, địa chỉ, toạ độ trạm, thông số). Không có UID, tên người góp hay ghi chú.
- Thống kê hãng xe: số gộp, theo AGENTS.md chỉ hiện khi có từ 5 thành viên.

## Những thứ app không có

- Không có SDK quảng cáo, không dùng mã quảng cáo. Bản Android dùng `firebase-auth` và `play-services-auth` (qua `@capacitor-firebase/authentication`), không có SDK Analytics gốc; GA4 chạy bằng JS SDK trong WebView.
- Không có SDK báo lỗi (Crashlytics, Sentry).
- Không thanh toán, không mua trong app.
- Quyền Android khai trong manifest: `INTERNET`, `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`. Không có quyền vị trí nền, camera, danh bạ, thông báo.
- Không có nhắn tin giữa người dùng.

## Điểm chưa chắc, cần chủ dự án kiểm

1. **Goong và Vietmap giữ toạ độ, chữ tìm kiếm bao lâu?** Không có bằng chứng họ xoá ngay, nên các form khai theo hướng thận trọng (có thu thập vị trí chính xác). Đọc điều khoản của hai bên; nếu họ cam kết không lưu, có thể khai nhẹ hơn.
2. **GA4 có chạy trong WebView của app không?** Mã cho phép (`isSupported()`), nên khai là có. Kiểm bằng DebugView của Firebase trên bản build thật.
3. **Thời hạn lưu của GA4**: xem trong Admin → Data retention của property rồi quyết định có ghi con số vào chính sách hay không.
4. **Manifest gộp của bản release có quyền `com.google.android.gms.permission.AD_ID` không?** Theo danh sách thư viện thì không, nhưng phải xem file `android/app/build/outputs/logs/manifest-merger-release-report.txt` sau khi build.
5. **Luồng xoá tài khoản** đã có trong app (`src/accountDeletion.ts`, `DELETE /api/me`) và khớp với `/xoa-tai-khoan/`.
6. **Sign in with Apple đã có trong app iOS** (xem `release-checklist.md`), thêm một dòng vào bảng trên và sửa trang chính sách, vốn đang chỉ nói tới đăng nhập Google.

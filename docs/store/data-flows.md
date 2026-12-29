# Dòng dữ liệu của app (rút từ mã nguồn)

Đây là gốc của trang chính sách bảo mật, form Data safety và nhãn quyền riêng tư App Store. Mỗi dòng có ghi file để kiểm lại.

Bản web và app iOS/Android chạy cùng một mã (`src/`), nên bảng này áp dụng cho cả ba, trừ Google Analytics (dòng 11, 12) chỉ chạy trên website. App gọi API ở `https://namngaymephai.com/api/*` (`src/platform.ts`).

## Bảng dòng dữ liệu

| # | Dữ liệu | Khi nào | Đi tới đâu | Gắn với tài khoản? | Để làm gì | Bắt buộc? |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Email, tên hiển thị, URL ảnh đại diện Google, Firebase UID. Với Apple: tên nếu người dùng cho phép, email hoặc địa chỉ chuyển tiếp, không có ảnh | Đăng nhập Google, hoặc Apple trong app iOS (`src/firebase.ts` → `signInWithGoogle`, `signInWithApple`) | Firebase Authentication (Google) | Có | Tài khoản | Tuỳ chọn. Nút chỉ hiện khi `VITE_ENABLE_LOGIN=1` |
| 2 | Địa chỉ IP, user agent lúc đăng nhập | Đăng nhập | Firebase Authentication tự ghi (theo tài liệu Firebase) | Có | Chống lạm dụng | Đi kèm đăng nhập |
| 3 | Danh sách mã trạm đã lưu, `updatedAt` | Đã đăng nhập và lưu trạm (`saveCloudSaved`) | Cloud Firestore `users/{uid}` | Có | Đồng bộ giữa các máy; đồng bộ trực tiếp bằng `onSnapshot` khi đang đăng nhập | Tuỳ chọn |
| 4 | Firebase ID token (chứa UID, tên, email, URL ảnh đại diện; máy chủ không lưu token) | Mỗi lần gọi API cần đăng nhập (`me`, `reports`, `submissions`, `name-reports`, `visits`, `camping`, `places`) | Cloudflare Pages Functions. Máy chủ chỉ lấy `sub`, `name`, `auth_time` và `sign_in_provider` (`server/lib.ts`) | Có | Xác thực | Đi kèm Community |
| 5 | Hồ sơ Community: UID, tên hiển thị, điểm, các bộ đếm, `day_key`, `created_at` | Lần đầu gọi `/api/me` (`ensureUser`) | Cloudflare D1, bảng `users` | Có | Community, bảng xếp hạng | Tuỳ chọn |
| 6 | Báo cáo trạm: UID, mã trạm, số trụ, kW tối đa, AC/DC, thời điểm | Gửi báo cáo (`POST /api/reports`) | Cloudflare D1, bảng `reports`; số gộp sang `station_facts` (không có UID) | Có (bảng `reports`) | Bổ sung dữ liệu trạm | Tuỳ chọn |
| 6b | Trạm mới tự báo: UID, điểm ghim (có thể là vị trí hiện tại nếu người dùng bấm “Dùng vị trí của tôi”), tên trạm, mạng, địa chỉ, số trụ, kW, AC/DC, ghi chú cho người duyệt, thời điểm | Bấm gửi trong “Báo trạm mới” (`POST /api/submissions`) | Cloudflare D1, bảng `station_submissions`, `station_submission_confirmations`. Chỉ công khai sau khi duyệt, không kèm UID và ghi chú | Có, tới khi xoá tài khoản | Bổ sung trạm còn thiếu | Tuỳ chọn |
| 6c | Báo cáo tên hiển thị: UID người báo, UID người bị báo, tên lúc đó, thời điểm | Bấm lá cờ cạnh tên (`POST /api/name-reports`) | Cloudflare D1, bảng `name_reports`. Không công khai; xoá khi một trong hai tài khoản bị xoá | Có | Kiểm duyệt | Tuỳ chọn |
| 6d | Xác nhận sạc: UID, mã trạm, dòng xe, cách thanh toán (nhãn chọn sẵn), quyền vào, thời điểm | Bấm gửi xác nhận tại trạm (`/api/visits`) | Cloudflare D1, bảng `charge_visits`. Công khai dòng xe, cách thanh toán, quyền vào và ngày; không kèm tên, UID | Có, tới khi gỡ hoặc xoá tài khoản | Cho biết trạm sạc được | Tuỳ chọn |
| 6e | Xác nhận camping: UID, mã bãi, đỗ xe, ngủ trong xe, dựng lều, đường vào, phí, thời điểm | Bấm gửi tại bãi camping (`/api/camping`) | Cloudflare D1, bảng `camp_reports`. Chỉ công khai số gộp trong 180 ngày | Có, tới khi gỡ hoặc xoá tài khoản | Thông tin bãi camping | Tuỳ chọn |
| 6f | Yêu cầu quản lý quán: UID, mã quán, liên kết trang công khai, ảnh mặt tiền, mã xác minh, trạng thái, giờ mở cửa, thời điểm | Gửi form “Địa điểm của tôi” (`/api/places`) | Cloudflare D1, bảng `place_claims`. Ảnh và giờ công khai sau khi duyệt; liên kết bị xoá khi duyệt hoặc từ chối; ảnh bị xoá khi huỷ, từ chối hoặc thu hồi | Có, tới khi xoá tài khoản | Xác minh và hiển thị quán | Tuỳ chọn |
| 7 | Xe của tôi: mã dòng xe, cờ hiện công khai | Chọn xe khi đã đăng nhập (`PATCH /api/me`) | Cloudflare D1, bảng `users` | Có | Lọc trạm, thống kê hãng xe | Tuỳ chọn |
| 8 | Toạ độ GPS chính xác | Bấm “Gần tôi”, “Vị trí của tôi”, xem đường đi, mở bằng `?nearme=1` (`useGeolocation`). Nút định vị trên bản đồ theo dõi vị trí khi app đang mở, dừng khi app bị ẩn | Ở trong bộ nhớ app để tính khoảng cách. **Không** gửi về máy chủ của mình (trừ điểm ghim người dùng tự gửi, dòng 6b), không lưu vào localStorage | Không | Sắp xếp theo khoảng cách | Tuỳ chọn |
| 9 | Toạ độ điểm đi (có thể là GPS) và điểm đến | Xem đường đi tới trạm, lập lịch trình (`fetchBestRoute`) | Goong `rsapi.goong.io/v2/direction`, nếu lỗi hoặc thiếu khoá thì Vietmap `maps.vietmap.vn/api` | Không | Tính tuyến | Tuỳ chọn |
| 10 | Chữ gõ trong ô tìm kiếm (từ 3 ký tự) kèm toạ độ `focus` (GPS hoặc điểm mốc, nếu có) | App gợi ý địa chỉ khi không có trạm khớp, hoặc người dùng bấm tìm địa chỉ (`AddressSuggest.tsx`) | Goong autocomplete, hoặc Vietmap | Không | Gợi ý địa chỉ | Tuỳ chọn |
| 11 | Sự kiện GA4 (xem danh sách bên dưới) | Chỉ trên website `https://namngaymephai.com`, bản production (`canMeasure`); không chạy trong app iOS/Android (theo mã nguồn, chưa kiểm bằng DebugView) | Google Analytics 4 qua Firebase JS SDK | Không. Mã không gọi `setUserId` hay `setUserProperties` | Thống kê sử dụng | Tự động |
| 12 | Thông tin thiết bị, trình duyệt, khu vực cỡ thành phố suy từ IP, mã phiên bản cài (client ID) | Cùng lúc với dòng 11 | Google Analytics 4 tự ghi | Không (gắn với mã ngẫu nhiên) | Thống kê sử dụng | Tự động |
| 13 | Địa chỉ IP, vùng bản đồ đang xem | Tải bản đồ nền | OpenFreeMap (mặc định), Esri (vệ tinh), Vietmap, Goong (khi chọn kiểu đó) | Không | Hiển thị bản đồ | Cần để có bản đồ |
| 14 | Địa chỉ IP | Tải phông chữ | Google Fonts (`app/index.html`, `index.html`, hai trang pháp lý) | Không | Phông chữ | Tự động |
| 15 | Địa chỉ IP, nhật ký truy cập | Mọi yêu cầu tới website và API | Cloudflare | Không | Phục vụ trang | Tự động |
| 16 | Toạ độ trạm; với lịch trình có thêm điểm đi, điểm đến | Người dùng bấm mở chỉ đường (`directions.ts`, `trip.ts` → `tripUrl`) | Google Maps, qua liên kết. Trên iPhone không có Google Maps thì chỉ đường một điểm mở Apple Maps (`src/native/links.ts`) | Theo tài khoản Google hoặc Apple của người dùng | Chỉ đường | Người dùng chủ động |
| 17 | Trạm đã lưu, xe đã chọn, giao diện, cờ đã tắt lời nhắc, cờ đã đăng nhập | Khi dùng | localStorage trên máy (`nnmp.*`, `mephai_install_dismissed_at`) | Không rời máy | Ghi nhớ lựa chọn | Tự động |

## Sự kiện GA4 gửi đi (`track()` trong `src/`)

Google Analytics chỉ chạy trên website: `canMeasure()` trong `src/measurement.ts` chỉ cho phép nguồn `https://namngaymephai.com`, còn app chạy ở `https://localhost` hoặc `capacitor://localhost` (theo mã nguồn, chưa kiểm bằng DebugView). Bảng dưới là của website.

| Sự kiện | Tham số |
| --- | --- |
| `screen_view` | `screen_name` (stations, cafes, food) |
| `select_content` | `content_type`, `item_id` (mã trạm hoặc quán) |
| `search` | `query_length` (độ dài, tối đa 50), `screen_name` |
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
| `login` | `method` (Google, Apple) |
| `logout` | không có |
| `get_directions` | `entry_type` (meal, trip, map) |
| `click_outbound` | `link_domain`, hoặc `item_id` (mã app sạc) |
| `home_view`, `home_to_directions`, `nearby_search`, `pwa_open`, `pwa_install`, `pwa_install_click`, `pwa_prompt_*`, `pwa_guide` | không có |
| `app_open`, `home_to_app`, `home_cta` | `entry_type` |
| `cohort_start`, `return_d1`, `return_d7`, `return_d30` | không có |
| `view_*`, `detail_*` | không có |
| `filter_brand`, `trip_filter` | `charging_network` |
| `filter_station`, `filter_place` | `filter_type`, `filter_value` (tỉnh và nước chỉ ghi `selected`); `filter_place` có thêm `screen_name` |
| `filter_radius`, `near_me_off`, `trip_radius`, `nearby_radius` | `radius_km` |
| `filter_all`, `filter_vinfast`, `filter_others`, `filter_vetc`, `clear_vetc`, `filters_expand`, `filters_collapse`, `select_vehicle`, `clear_vehicle` | không có |
| `reset_filters` | `screen_name` |
| `nav_tab` | `tab_name` |
| `map_style`, `map_globe`, `map_cafes` | `map_style` hoặc `enabled` |
| `map_locate`, `search_area`, `route_ready`, `route_error`, `copy_coords`, `change_theme` | không có |
| `nearby_maps` | `category` |
| `nearby_*` khác (`nearby_` + chế độ được chọn) | không có |
| `battery_plan` | `plan_result`, `stop_count` |
| `camp_trip_toggle` | `enabled` |
| `battery_apply`, `battery_clear`, `trip_sample`, `trip_custom`, `trip_auto`, `trip_manual`, `trip_locate`, `trip_error`, `camp_trip_add` | không có |
| `charge_confirm`, `charge_update`, `charge_remove` | `charging_network` |
| `charge_form_open`, `charge_login_prompt`, `charge_submit_error`, `camp_report`, `camp_remove` | không có |
| `business_claim`, `business_cancel`, `business_hours` | `item_id` (mã quán) |
| `community_open`, `leaderboard_open`, `charging_apps_open`, `delete_account` | không có |

Không có sự kiện nào mang email, UID hay toạ độ người dùng. Sự kiện `search` chỉ gửi độ dài chuỗi tìm kiếm, không gửi nội dung. `AGENTS.md` chưa liệt kê `unsave_station` và `community_report`.

## Thông tin công khai

- Bảng xếp hạng (`GET /api/leaderboard`): tên hiển thị, điểm, cấp bậc, số lần góp của 20 người đứng đầu. Dòng xe chỉ hiện khi `vehicle_public = 1`.
- Tên hiển thị mặc định là **từ cuối trong tên Google hoặc Apple** (`defaultNickname`). Người dùng đổi được. `cleanNickname` giới hạn 2–24 ký tự và lọc từ tục, mạo danh, liên kết, số điện thoại. Mỗi dòng kèm một mã ngẫu nhiên (`public_id`) để báo cáo tên, không suy ra được UID.
- `GET /api/facts` và `/api/stations/[id]`: số trụ, kW, AC/DC, đã xác nhận hay chưa. Không có UID hay tên.
- `GET /api/community-stations`: trạm thành viên báo đã được duyệt (tên, mạng, địa chỉ, toạ độ trạm, thông số). Không có UID, tên người góp hay ghi chú.
- Xác nhận sạc tại trạm (dòng 6d): dòng xe, cách thanh toán, quyền vào và ngày. Không có UID hay tên.
- Xác nhận camping (dòng 6e): chỉ số gộp trong 180 ngày.
- `GET /api/places`: quán đã xác minh, ảnh mặt tiền và giờ mở cửa (dòng 6f). Không có UID, tên hay liên kết bằng chứng.
- Thống kê hãng xe: số gộp, theo AGENTS.md chỉ hiện khi có từ 5 thành viên.

## Những thứ app không có

- Không có SDK quảng cáo, không dùng mã quảng cáo. Bản Android dùng `firebase-auth` và `play-services-auth` (qua `@capacitor-firebase/authentication`), không có SDK Analytics gốc; GA4 (JS SDK) chỉ khởi động trên website.
- Không có SDK báo lỗi (Crashlytics, Sentry).
- Không thanh toán, không mua trong app.
- Quyền Android khai trong manifest: `INTERNET`, `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`. Không có quyền vị trí nền, camera, danh bạ, thông báo. Ảnh mặt tiền quán đi qua bộ chọn tệp của máy. Trên iOS, bộ chọn đó có thể mở camera nên cần `NSCameraUsageDescription`.
- Thẻ huy hiệu để chia sẻ được vẽ trên máy, không gửi về máy chủ của mình.
- Không có nhắn tin giữa người dùng.

## Điểm chưa chắc, cần chủ dự án kiểm

1. **Goong và Vietmap giữ toạ độ, chữ tìm kiếm bao lâu?** Không có bằng chứng họ xoá ngay, nên các form khai theo hướng thận trọng (có thu thập vị trí chính xác). Đọc điều khoản của hai bên; nếu họ cam kết không lưu, có thể khai nhẹ hơn.
2. **Xác nhận GA4 không chạy trong app.** Google Analytics chỉ chạy trên website: `canMeasure()` trong `src/measurement.ts` chỉ cho phép nguồn `https://namngaymephai.com`, còn app chạy ở `https://localhost` hoặc `capacitor://localhost` (theo mã nguồn, chưa kiểm bằng DebugView). Kiểm trên bản build thật.
3. **Thời hạn lưu của GA4**: xem trong Admin → Data retention của property rồi quyết định có ghi con số vào chính sách hay không.
4. **Manifest gộp của bản release có quyền `com.google.android.gms.permission.AD_ID` không?** Theo danh sách thư viện thì không, nhưng phải xem file `android/app/build/outputs/logs/manifest-merger-release-report.txt` sau khi build.
5. **Luồng xoá tài khoản** đã có trong app (`src/accountDeletion.ts`, `DELETE /api/me`) và khớp với `/xoa-tai-khoan/`.
6. **Payment Info trên nhãn App Store** (dòng 6d) và **Phone Number**: xem “Hai mục chủ dự án quyết định” trong `app-store-privacy.md`.

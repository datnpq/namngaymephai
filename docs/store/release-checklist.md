# Danh sách việc trước khi nộp app

Đánh dấu từng dòng. Mục **[Chặn]** là thứ sẽ làm app bị từ chối hoặc không nộp được; mục **[Nên]** không chặn nhưng đáng làm.

Trạng thái ghi theo mã nguồn ngày 29/12/2026.

## 1. Quyết định trước: bản đầu có bật đăng nhập không?

Đăng nhập (`VITE_ENABLE_LOGIN=1`) kéo theo phần lớn các việc khó trong danh sách này:

| Khi bật đăng nhập, phải có | Android | iOS |
| --- | --- | --- |
| Xoá tài khoản ngay trong app | Bắt buộc | Bắt buộc (guideline 5.1.1(v)) |
| Trang web xoá tài khoản | Bắt buộc | Không đòi |
| Thêm một cách đăng nhập ngoài Google (thường là Sign in with Apple) | Không | Bắt buộc (guideline 4.8) |
| Lọc, báo cáo, chặn với nội dung do người dùng tạo | Nên | Bắt buộc (guideline 1.2), xem `content-rating.md` |
| Tài khoản thử cho người duyệt | Bắt buộc | Bắt buộc |

Nộp bản đầu với đăng nhập tắt thì bỏ được cả bảng trên, và bản đồ, lọc, “Gần tôi”, lịch trình vẫn đủ dùng. Nếu chọn cách này, bỏ các dòng về đăng nhập và Cộng đồng trong listing, và dùng phần “chưa bật đăng nhập” trong hai file khai báo dữ liệu.

- [ ] Đã quyết định, và ghi lại ở đây: ______

## 2. Chung cho cả hai cửa hàng

- [ ] **[Chặn]** Thay các chỗ trống `[[…]]` còn lại trong `docs/store/` (`git grep "\[\["`). Các trang trong `public/` không còn chỗ trống. Tên phải khớp tên nhà phát triển trên cửa hàng.
- [ ] **[Chặn]** Deploy website để hai trang này mở được, không lỗi, không cần đăng nhập:
  - https://namngaymephai.com/chinh-sach-bao-mat/
  - https://namngaymephai.com/dieu-khoan/
- [ ] **[Chặn nếu bật đăng nhập]** Trang https://namngaymephai.com/xoa-tai-khoan/ mở được trên bản web đã deploy. Trang đã có trong `public/xoa-tai-khoan/`.
- [x] **[Chặn nếu bật đăng nhập]** Xoá tài khoản làm được ngay trong app, không chỉ là một liên kết ra web.
- [ ] **[Chặn]** Sau khi luồng xoá tài khoản xong, sửa mục 7 của trang chính sách cho khớp: xoá những gì, trong bao lâu, số liệu đã gộp vào `station_facts` có giữ lại không.
- [ ] **[Chặn]** Có email hỗ trợ thật, hiện công khai. Apple đòi Support URL dẫn tới trang có thông tin liên hệ; trang chủ hiện chưa có.
- [ ] **[Nên]** Nhờ người có chuyên môn pháp lý đọc hai trang pháp lý (do AI soạn từ mã nguồn).
- [ ] **[Nên]** Thêm ba trang mới vào `public/sitemap.xml` (nhánh này không sửa file đó).
- [ ] Google Analytics: **tắt Google signals**, không liên kết Google Ads. Ghi lại thời hạn lưu dữ liệu (Admin → Data retention).
- [ ] **[Chặn]** Dùng DebugView xác nhận bản app thật **không** gửi sự kiện Analytics (theo mã nguồn là không, chưa kiểm bằng DebugView). Hai form và trang chính sách đang ghi như vậy; nếu có sự kiện thì phải sửa cả ba.
- [ ] **[Chủ dự án quyết định]** Payment Info (đang khai) và Phone Number (không khai) trên nhãn App Store, xem `app-store-privacy.md`.
- [ ] Đọc điều khoản dữ liệu của Goong và Vietmap; sửa hai form nếu cần (xem điều kiện trong `play-data-safety.md`, `app-store-privacy.md`).
- [ ] Chạy `node docs/store/check-listing.mjs` sau lần sửa listing cuối.
- [ ] Số liệu trong listing (“hơn 23.000 trạm”, “hơn 20 mạng sạc”, “hơn 8.000 quán cà phê”, “hơn 12.000 quán ăn”) còn đúng với `public/data/`.
- [ ] Chụp ảnh theo [`screenshots.md`](screenshots.md).
- [ ] Trên máy thật, từ bản build sẽ nộp: bản đồ hiện; “Gần tôi” hỏi quyền rồi chạy; **từ chối** quyền vị trí thì app vẫn dùng được; tìm địa chỉ; lịch trình; mở chỉ đường (iPhone: thử cả khi có và không có Google Maps); chia sẻ trạm; mở liên kết chính sách.
- [ ] Bản build gọi API ở `https://namngaymephai.com` và không còn khoá thử, địa chỉ `localhost`.

## 3. CH Play

### Tài khoản

- [ ] Tài khoản Play Console đã xác minh danh tính. Tài khoản tổ chức cần số D-U-N-S.
- [ ] **[Chặn với tài khoản cá nhân tạo sau 13/11/2023]** Chạy **closed test với ít nhất 12 người thử, giữ liên tục 14 ngày**, rồi mới bấm “Apply for production” được. Google duyệt đơn thường trong 7 ngày. Tính khoảng thời gian này vào kế hoạch.

### Bản build

- [x] Target API: Google đòi app mới nhắm tới Android 16 (API 36) trở lên từ 31/8/2026. `android/variables.gradle` đang đặt `targetSdkVersion = 37`. Đạt.
- [ ] **[Chặn]** Tạo khoá upload, bật Play App Signing, build `.aab` đã ký (`./gradlew bundleRelease`). Keystore và mật khẩu **không** đưa vào repo.
- [ ] **[Chặn nếu bật đăng nhập]** Thêm vào Firebase console dấu vân tay SHA-1 **và SHA-256** của cả khoá upload lẫn khoá *App signing* do Google giữ (Play Console → Release → Setup → App signing). Thiếu khoá của Google thì đăng nhập chạy ở bản thử trên máy nhưng hỏng ở bản tải từ cửa hàng. Tải lại `google-services.json` sau khi thêm; file này không commit.
- [ ] `versionCode` tăng mỗi lần tải lên. Số này tính từ `version` trong `package.json` (1.3.0 → `1030000`, xem `node scripts/android-version.mjs`); build lại cùng phiên bản thì tăng `NNMP_BUILD_NUMBER`.
- [ ] Mở `android/app/build/outputs/logs/manifest-merger-release-report.txt`, xác nhận **không có** `com.google.android.gms.permission.AD_ID`. Chưa kiểm được trong nhánh này.
- [ ] Bản release bật `minifyEnabled true`: thử đăng nhập và mở bản đồ trên chính bản release, không chỉ bản debug.

### Play Console

- [ ] Store listing: dán từ [`play-listing.md`](play-listing.md). Biểu tượng 512 × 512, feature graphic 1024 × 500, ít nhất 2 ảnh điện thoại (nên 4 trở lên).
- [ ] Data safety: điền theo [`play-data-safety.md`](play-data-safety.md).
- [ ] Content rating, Target audience, Ads, App access và các khai báo khác: theo [`content-rating.md`](content-rating.md) và bảng cuối của `play-data-safety.md`.
- [ ] Privacy policy URL.
- [ ] Chọn quốc gia phát hành (ít nhất Việt Nam).
- [ ] **[Nên]** Đọc chính sách nội dung do người dùng tạo và chính sách quyền vị trí của Play. Hai trang này chưa đối chiếu trong nhánh.

## 4. App Store

### Điều kiện

- [ ] Máy Mac, **Xcode 26 trở lên** (Apple đòi build bằng SDK iOS 26 từ 28/4/2026), tài khoản Apple Developer Program.
- [x] Thư mục `ios/` đã có, build bằng Codemagic.
- [x] Đăng ký Bundle ID `com.namngaymephai.app`.

### Dự án Xcode

- [x] **[Chặn]** `Info.plist` có `NSLocationWhenInUseUsageDescription`.
- [ ] **[Chặn]** `Info.plist` có `NSCameraUsageDescription` (đã thêm); thử “Chụp ảnh” và chọn ảnh từ thư viện trong form nhận quán trên iPhone thật.
- [ ] **[Chặn]** `PrivacyInfo.xcprivacy` nằm trong Copy Bundle Resources (đã thêm, chờ job iOS build check xác nhận) và khớp `app-store-privacy.md`.
- [ ] Biểu tượng 1024 × 1024 không alpha.
- [ ] Quyết định có hỗ trợ iPad không. Có thì phải chụp ảnh iPad 13" và thử giao diện trên iPad.
- [ ] Privacy manifest: sửa mọi cảnh báo về required reason API khi tải bản build lên.
- [x] Khai báo mã hoá xuất khẩu: `Info.plist` đã có `ITSAppUsesNonExemptEncryption = false` (app chỉ dùng HTTPS của hệ điều hành).

### Điểm dễ bị từ chối

- [ ] **[Chặn nếu bật đăng nhập] Guideline 4.8.** App dùng đăng nhập Google thì phải có thêm một lựa chọn tương đương chỉ lấy tên và email, cho ẩn email, không thu thập tương tác để quảng cáo. Sign in with Apple đáp ứng và đã có trong mã (`capacitor.config.ts` có `providers: ['google.com', 'apple.com']`). Còn phải thử trên iPhone thật, kể cả tài khoản không cho tên. Xem `docs/native/apple-signin.md`.
- [ ] **[Chặn nếu bật đăng nhập] Guideline 5.1.1(v).** Xoá tài khoản trong app. Apple còn yêu cầu thu hồi token Sign in with Apple khi xoá: mã đã có, cần khoá Apple trong Firebase và thử trên máy thật.
- [ ] **[Chặn nếu bật đăng nhập] Guideline 1.2.** Xem bảng hiện trạng trong [`content-rating.md`](content-rating.md).
- [ ] **Guideline 4.2 (không chỉ là website đóng gói).** App là một web view. Những thứ giúp qua: đăng nhập gốc, quyền vị trí gốc, bản đồ tương tác, không có thanh địa chỉ hay liên kết “Trang chủ”, không có lời mời cài PWA (đã ẩn qua `src/platform.ts`). Kiểm rằng không màn hình nào trông như trang web: không có chân trang web, không mở trang ngoài ngay trong web view.
- [ ] **Guideline 5.1.5 (vị trí).** Chỉ xin quyền khi người dùng bấm tính năng cần vị trí, và app phải dùng được khi bị từ chối. Mã hiện làm đúng như vậy; thử lại trên máy.
- [ ] Mô tả, ảnh chụp không nhắc tới Android hay CH Play (`check-listing.mjs` có kiểm phần chữ).
- [ ] Tên app trên máy và trên cửa hàng khớp nhau: “Nằm Ngay Mé Phải”.

### App Store Connect

- [ ] App Information, phiên bản: dán từ [`app-store-listing.md`](app-store-listing.md).
- [ ] App Privacy: điền theo [`app-store-privacy.md`](app-store-privacy.md).
- [ ] Age Rating: theo [`content-rating.md`](content-rating.md).
- [ ] App Review Information: tên, số điện thoại, email liên hệ; tài khoản thử nếu bật đăng nhập; ghi chú cho người duyệt (mẫu ở cuối `app-store-listing.md`). Người duyệt ở ngoài Việt Nam: ghi rõ app vẫn xem được bản đồ khi không ở Việt Nam, và “Gần tôi” sẽ không có trạm nào ở gần họ.
- [ ] Nếu phát hành ở EU: khai trạng thái trader theo DSA. Chỉ phát hành ở Việt Nam thì không cần.

## 5. Tuỳ chọn: mở liên kết chia sẻ thẳng vào app

Không cần cho bản đầu. Khi làm, theo [`templates/README.md`](templates/README.md): file trên website, khai báo trong app và mã nhận liên kết phải đi cùng nhau.

## 6. Sau khi phát hành

- [ ] Khi mã đổi cách xử lý dữ liệu: sửa `data-flows.md` → trang chính sách (đổi cả ngày cập nhật) → hai form. Cả hai form sửa được mà không cần nộp bản app mới.
- [ ] Mỗi năm Google nâng mức target API tối thiểu (thường vào cuối tháng 8), Apple nâng phiên bản Xcode tối thiểu (thường vào tháng 4). Xem hai trang ở mục Nguồn.
- [ ] Trả lời thư của người dùng về dữ liệu trong thời hạn hợp lý; ghi lại các yêu cầu xoá.

## Nguồn

- Target API của Play: https://support.google.com/googleplay/android-developer/answer/11926878
- Thử nghiệm kín 12 người, 14 ngày: https://support.google.com/googleplay/android-developer/answer/14151465
- Xoá tài khoản trên Play: https://support.google.com/googleplay/android-developer/answer/13327111
- App Review Guidelines (1.2, 4.2, 4.8, 5.1.1, 5.1.5): https://developer.apple.com/app-store/review/guidelines/
- Xoá tài khoản trong app (Apple): https://developer.apple.com/support/offering-account-deletion-in-your-app/
- Yêu cầu sắp áp dụng của Apple: https://developer.apple.com/news/upcoming-requirements/

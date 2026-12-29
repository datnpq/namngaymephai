# Form Data safety (CH Play)

Điền tại Play Console → Policy → App content → Data safety. Mọi câu trả lời suy ra từ [`data-flows.md`](data-flows.md); số trong ngoặc như (dòng 9) trỏ về bảng ở đó.

Các câu trả lời dưới đây dành cho bản **có bật đăng nhập** (`VITE_ENABLE_LOGIN=1`). Phần cuối ghi những gì bỏ đi nếu bản phát hành chưa bật.

## Cách Google định nghĩa, và vì sao khai như vậy

- **Thu thập (collect)** là đưa dữ liệu ra khỏi máy người dùng, **kể cả** do SDK, thư viện và WebView mà app kiểm soát gửi đi. App này là một WebView chạy mã của mình, nên mọi thứ mã web gửi đi đều tính.
- Vì vậy toạ độ gửi cho Goong/Vietmap (dòng 9, 10) **là thu thập**, dù máy chủ của mình không bao giờ nhận. Trang chính sách nói “máy chủ của chúng tôi không nhận toạ độ”, trừ điểm ghim người dùng tự gửi khi báo trạm mới (dòng 6b); hai câu không mâu thuẫn.
- **Chia sẻ (share)** là chuyển dữ liệu cho bên thứ ba. Không tính là chia sẻ khi bên nhận là *nhà cung cấp dịch vụ* xử lý thay mình, hoặc khi người dùng tự bấm để chuyển. Google (Firebase), Cloudflare, Goong và Vietmap được khai theo diện nhà cung cấp dịch vụ; mở Google Maps là do người dùng bấm (dòng 16).
- **Xử lý tức thời (ephemeral)** chỉ đúng khi dữ liệu nằm trong bộ nhớ và không được giữ lâu hơn một yêu cầu. Mình không chứng minh được điều đó cho Goong hay Vietmap, nên mọi mục đều trả lời **không** tức thời.
- Dữ liệu chỉ nằm trên máy (dòng 8 khi chỉ sắp xếp theo khoảng cách, dòng 17) không phải khai.

## Câu hỏi chung

| Câu hỏi | Trả lời | Căn cứ |
| --- | --- | --- |
| App có thu thập hoặc chia sẻ loại dữ liệu người dùng bắt buộc khai không? | **Có** | Xem bảng dưới |
| Mọi dữ liệu thu thập có được mã hoá khi truyền không? | **Có** | Mọi địa chỉ trong `src/`, `server/`, `functions/` đều là `https://`; đã tìm `http://` và không thấy địa chỉ nào |
| App cho phép tạo tài khoản bằng cách nào? | **OAuth** (đăng nhập Google; Apple chỉ có trong ứng dụng iPhone) | `src/firebase.ts` |
| Liên kết xoá tài khoản | `https://namngaymephai.com/xoa-tai-khoan/` | Trang `public/xoa-tai-khoan/`; phải mở được trước khi nộp |
| Có cho xoá một phần dữ liệu mà không xoá tài khoản không? | **Có, một phần**: gỡ được trạm đã lưu, xác nhận sạc, xác nhận camping và yêu cầu quản lý quán đang chờ | Báo cáo số trụ và ảnh quán đã duyệt chưa gỡ được trong app, phải liên hệ. Câu này không bắt buộc |

Tên các lựa chọn ở hàng “tạo tài khoản” ghi theo trí nhớ về giao diện console, có thể khác đôi chút.

## Loại dữ liệu cần khai

Mọi dòng: **Chia sẻ = Không**, **Xử lý tức thời = Không**.

“Bắt buộc” trong form nghĩa là người dùng không tắt được; “Tuỳ chọn” nghĩa là chỉ phát sinh khi người dùng chọn dùng tính năng đó.

| Nhóm → Loại dữ liệu | Thu thập | Bắt buộc hay tuỳ chọn | Mục đích | Lấy từ đâu |
| --- | --- | --- | --- | --- |
| Location → **Precise location** | Có | Tuỳ chọn | App functionality | Toạ độ GPS làm điểm đi khi tính đường, và làm điểm `focus` khi gợi ý địa chỉ, gửi tới Goong/Vietmap (dòng 9, 10); điểm ghim khi báo trạm mới có thể là vị trí hiện tại, lưu ở máy chủ của mình (dòng 6b) |
| Location → **Approximate location** | Có | Bắt buộc | Analytics | Giữ theo hướng thận trọng: GA4 không chạy trong app (theo mã nguồn, chưa kiểm bằng DebugView), nhưng chưa đối chiếu dữ liệu do SDK Google trên Android thu thập |
| Personal info → **Name** | Có | Tuỳ chọn | App functionality, Account management | Tên Google trong Firebase Auth; tên hiển thị trong D1 (dòng 1, 4, 5) |
| Personal info → **Email address** | Có | Tuỳ chọn | Account management | Firebase Auth giữ email (dòng 1). Máy chủ của mình không đọc email |
| Personal info → **User IDs** | Có | Tuỳ chọn | App functionality, Account management | Firebase UID trong Firestore và D1 (dòng 1, 3, 5, 6) |
| Personal info → **Other info** | Có | Tuỳ chọn | App functionality, Personalization | Dòng xe đã chọn (dòng 7); URL ảnh đại diện Google do Firebase Auth giữ (dòng 1) |
| App activity → **In-app search history** | Có | Tuỳ chọn | App functionality | Chữ tìm kiếm gửi Goong/Vietmap để gợi ý địa chỉ (dòng 10) |
| Photos and videos → **Photos** | Có | Tuỳ chọn | App functionality | Ảnh mặt tiền quán người dùng tự gửi khi yêu cầu quản lý địa điểm (dòng 6f). Người dùng đồng ý công khai trước khi gửi |
| App activity → **Other user-generated content** | Có | Tuỳ chọn | App functionality | Báo cáo trạm, trạm mới, xác nhận sạc (cách thanh toán chỉ là nhãn chọn sẵn), xác nhận camping, liên kết và giờ mở cửa của quán, tên hiển thị (dòng 5, 6, 6b–6f) |
| App activity → **Other actions** | Có | Tuỳ chọn | App functionality | Danh sách trạm đã lưu đồng bộ lên Firestore (dòng 3) |
| Device or other IDs → **Device or other IDs** | Có | Bắt buộc | Analytics | Giữ theo hướng thận trọng, cùng lý do với Approximate location |

## Loại dữ liệu trả lời “Không”

| Loại | Vì sao |
| --- | --- |
| Address, Phone number, các mục nhạy cảm của Personal info | App không hỏi |
| Financial info | App không nhận số thẻ, số tài khoản hay giao dịch. Cách thanh toán trong xác nhận sạc chỉ là nhãn chọn sẵn, đã khai ở Other user-generated content. Chưa đối chiếu định nghĩa của Google; nhãn App Store khai Payment Info theo định nghĩa của Apple |
| Health and fitness, Messages, Audio, Files and docs, Calendar, Contacts | Không có tính năng nào đụng tới |
| Photos and videos → Videos | App không nhận video. Ảnh đại diện Google là một URL, đã khai ở Other info |
| App activity → App interactions | Sự kiện GA4 chỉ gửi từ website (dòng 11), xem điều kiện 4 |
| App activity → Installed apps | Không đọc |
| Web browsing | Không có |
| App info and performance (crash logs, diagnostics) | Không có Crashlytics, Sentry hay SDK báo lỗi nào |

## Điều kiện để các câu trả lời trên còn đúng

Kiểm trước khi nộp, và kiểm lại mỗi lần đổi cấu hình:

1. **Google Analytics trên website không bật Google signals và không liên kết với Google Ads.** Xem tại Analytics → Admin → Data collection. App không chạy GA4 (điều kiện 4); nếu sau này có, bật hai thứ đó sẽ phải khai mục đích Advertising và khai là chia sẻ.
2. **Manifest gộp của bản release không có quyền `com.google.android.gms.permission.AD_ID`.** Xem `android/app/build/outputs/logs/manifest-merger-release-report.txt` sau khi build. Nếu có, hoặc gỡ quyền đó, hoặc khai Advertising ID. Console cũng hỏi riêng câu “app có dùng advertising ID không”: trả lời **Không**.
3. **Điều khoản của Goong và Vietmap** không cho họ dùng toạ độ, chữ tìm kiếm vào mục đích riêng. Chưa đọc được. Nếu họ có dùng, đổi hai dòng Precise location và In-app search history sang **Chia sẻ = Có**.
4. **App không gửi sự kiện Google Analytics.** Google Analytics chỉ chạy trên website: `canMeasure()` trong `src/measurement.ts` chỉ cho phép nguồn `https://namngaymephai.com`, còn app chạy ở `https://localhost` hoặc `capacitor://localhost` (theo mã nguồn, chưa kiểm bằng DebugView). Kiểm trên bản build thật trước khi nộp; nếu thấy sự kiện từ app, khai lại App interactions (Bắt buộc, Analytics).
5. Không thêm SDK mới (quảng cáo, báo lỗi, thông báo đẩy) mà chưa sửa form.
6. Đối chiếu trang dữ liệu SDK Firebase Authentication và Google Sign-In trên Android (mục Nguồn). Nếu chúng không thu thập vị trí ước chừng hay mã thiết bị, bỏ được hai dòng Approximate location và Device or other IDs.

## Nếu bản phát hành chưa bật đăng nhập

- Bỏ: Name, Email address, User IDs, Other info, Photos, Other user-generated content, Other actions.
- “Tạo tài khoản”: chọn app không cho tạo tài khoản. Không cần liên kết xoá tài khoản.
- Giữ nguyên: Precise location, Approximate location, In-app search history, Device or other IDs.

Lưu ý: bản Android hiện luôn đóng gói `firebase-auth` và `play-services-auth` dù có bật nút hay không. Khi nút tắt, không có lệnh đăng nhập nào chạy, nên không có dữ liệu tài khoản nào rời máy.

## Các khai báo khác trong App content

| Mục | Trả lời |
| --- | --- |
| Privacy policy | https://namngaymephai.com/chinh-sach-bao-mat/ |
| Ads | Không có quảng cáo |
| App access | Mọi tính năng chính dùng được không cần đăng nhập. Nếu bật đăng nhập, cấp một tài khoản Google thử cho người duyệt |
| Target audience | Chọn từ 18 tuổi trở lên. Không chọn nhóm dưới 13 để khỏi rơi vào chính sách Families |
| Content rating | Xem [`content-rating.md`](content-rating.md) |
| News app, Health apps, Financial features, Government apps | Không |
| Quyền vị trí | Chỉ dùng khi app đang mở (`ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`). Không có `ACCESS_BACKGROUND_LOCATION`, nên không phải nộp tờ khai vị trí nền |

## Nguồn

- Form Data safety, định nghĩa và miễn trừ: https://support.google.com/googleplay/android-developer/answer/10787469
- Yêu cầu xoá tài khoản: https://support.google.com/googleplay/android-developer/answer/13327111
- Dữ liệu các SDK Firebase thu thập trên Android (Authentication, Firestore): https://firebase.google.com/docs/android/play-data-disclosure
- Dữ liệu Google Analytics 4 thu thập mặc định: https://support.google.com/analytics/answer/12017362

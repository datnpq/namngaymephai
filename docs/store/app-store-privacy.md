# Nhãn quyền riêng tư App Store

Điền tại App Store Connect → App Privacy. Mọi câu trả lời suy ra từ [`data-flows.md`](data-flows.md); số trong ngoặc như (dòng 9) trỏ về bảng ở đó.

Các câu trả lời dưới đây dành cho bản **có bật đăng nhập**. Phần cuối ghi những gì bỏ đi nếu chưa bật.

## Cách Apple định nghĩa, và vì sao khai như vậy

- **Thu thập (collect)** là đưa dữ liệu ra khỏi máy theo cách để mình *hoặc đối tác bên thứ ba* truy cập được lâu hơn thời gian cần để trả lời yêu cầu. Phải khai cả phần do SDK, công cụ phân tích và nội dung chạy trong web view của app thu thập.
- Toạ độ và chữ tìm kiếm gửi cho Goong/Vietmap (dòng 9, 10): mình không chứng minh được họ bỏ ngay sau khi trả kết quả, nên **khai là có thu thập**.
- **Gắn với danh tính (linked)**: dữ liệu đi kèm tài khoản, thiết bị hoặc chi tiết khác đủ để biết là của ai. Dữ liệu tài khoản và Community là có gắn. Sự kiện Analytics và yêu cầu tới Goong/Vietmap không mang mã tài khoản (mã không gọi `setUserId`), nên khai là không gắn.
- **Theo dõi (tracking)**: ghép dữ liệu của app với dữ liệu của bên khác để quảng cáo, hoặc đưa cho bên môi giới dữ liệu. App không làm việc nào trong đó.
- Dữ liệu chỉ nằm trên máy (dòng 8 khi chỉ sắp xếp theo khoảng cách, dòng 17) không phải khai. IP và nhật ký máy chủ dùng xong rồi bỏ thường cũng không phải khai.

## Câu hỏi mở đầu

| Câu hỏi | Trả lời |
| --- | --- |
| Do you or your third-party partners collect data from this app? | **Yes** |
| Dữ liệu có dùng để theo dõi (tracking) không? | **No**, cho mọi loại dữ liệu |

Vì không theo dõi, app **không** cần hộp thoại App Tracking Transparency và không khai `NSUserTrackingUsageDescription`.

## Loại dữ liệu cần khai

| Nhóm → Loại | Mục đích | Gắn với danh tính | Lấy từ đâu |
| --- | --- | --- | --- |
| Contact Info → **Name** | App Functionality | Có | Tên Google trong Firebase Auth; tên hiển thị trong D1 (dòng 1, 4, 5) |
| Contact Info → **Email Address** | App Functionality | Có | Firebase Auth giữ email (dòng 1) |
| Location → **Precise Location** | App Functionality | Có | Điểm ghim khi báo trạm mới có thể là vị trí hiện tại, lưu kèm UID (dòng 6b). Toạ độ GPS gửi Goong/Vietmap để tính đường và gợi ý địa chỉ thì không kèm tài khoản (dòng 9, 10) |
| Location → **Coarse Location** | Analytics | Không | Google Analytics suy khu vực cỡ thành phố từ IP (dòng 12) |
| Search History → **Search History** | Analytics, App Functionality | Không | `search_term` trong GA4 (dòng 11); chữ tìm kiếm gửi Goong/Vietmap (dòng 10) |
| Identifiers → **User ID** | App Functionality | Có | Firebase UID trong Firestore và D1 (dòng 1, 3, 5, 6) |
| Identifiers → **Device ID** | Analytics | Không | Mã phiên bản cài của Google Analytics (dòng 12) |
| User Content → **Other User Content** | App Functionality | Có | Báo cáo trạm, tên hiển thị trên bảng xếp hạng (dòng 5, 6) |
| Usage Data → **Product Interaction** | Analytics | Không | Sự kiện GA4 (dòng 11) |
| Other Data → **Other Data Types** | App Functionality, Product Personalization | Có | Danh sách trạm đã lưu trên Firestore (dòng 3); dòng xe đã chọn (dòng 7); URL ảnh đại diện Google (dòng 1) |

Trạm đã lưu và dòng xe được xếp vào *Other Data Types* thay vì *Product Interaction* để mục Product Interaction (chỉ gồm sự kiện Analytics) giữ được câu trả lời “không gắn với danh tính”. Apple chỉ cho một câu trả lời “gắn hay không” cho mỗi loại dữ liệu.

## Loại dữ liệu không khai

Phone Number, Physical Address, Health & Fitness, Financial Info, Sensitive Info, Contacts, Emails or Text Messages, Photos or Videos, Audio Data, Gameplay Content, Customer Support, Browsing History, Purchases, Advertising Data, Diagnostics (app không có SDK báo lỗi), Surroundings, Body.

## Điều kiện để các câu trả lời trên còn đúng

1. **Google Analytics không bật Google signals và không liên kết với Google Ads.** Nếu bật, câu trả lời về tracking và mục đích quảng cáo phải sửa.
2. **Bản iOS có chạy Google Analytics trong web view.** Mã cho phép, nên khai là có. Kiểm bằng DebugView trên bản build thật.
3. **Điều khoản của Goong và Vietmap** chưa đọc được. Nếu họ cam kết không giữ dữ liệu sau khi trả kết quả, có thể bỏ Precise Location và phần App Functionality của Search History.
4. **Khi thêm Sign in with Apple** (bắt buộc cho bản iOS, xem `release-checklist.md`): các loại dữ liệu không đổi (Name, Email Address, User ID), nhưng email có thể là địa chỉ chuyển tiếp của Apple. Sửa `data-flows.md` và trang chính sách.
5. Nếu bản iOS dùng SDK Firebase gốc ngoài Authentication, đối chiếu thêm với bảng của Firebase ở mục Nguồn.

## Nếu bản phát hành chưa bật đăng nhập

- Bỏ: Name, Email Address, User ID, Other User Content, Other Data Types.
- Giữ: Precise Location, Coarse Location, Search History, Device ID, Product Interaction.

## Việc liên quan trong dự án Xcode

Chưa có thư mục `ios/`. Khi tạo:

- Thêm vào `Info.plist` khoá `NSLocationWhenInUseUsageDescription`. App gọi `navigator.geolocation` trong web view, thiếu khoá này thì iOS không hỏi quyền và “Gần tôi” không chạy. Gợi ý câu chữ:

  ```text
  Nằm Ngay Mé Phải dùng vị trí của bạn để tìm trạm sạc gần bạn và tính đường đi tới trạm.
  ```

- **Không** thêm `NSLocationAlwaysAndWhenInUseUsageDescription`: app không lấy vị trí khi chạy nền.
- Privacy manifest (`PrivacyInfo.xcprivacy`): Apple yêu cầu khai lý do cho các API thuộc nhóm “required reason”, kể cả API do SDK bên thứ ba gọi. Capacitor và Firebase kèm manifest riêng; chưa kiểm được app có cần thêm manifest của chính nó hay không. Xcode sẽ báo khi tải bản build lên.

## Nguồn

- Định nghĩa và danh sách loại dữ liệu: https://developer.apple.com/app-store/app-privacy-details/
- Dữ liệu các SDK Firebase thu thập trên nền tảng Apple: https://firebase.google.com/docs/ios/app-store-data-collection
- Dữ liệu Google Analytics 4 thu thập mặc định: https://support.google.com/analytics/answer/12017362
- Yêu cầu về required reason API: https://developer.apple.com/news/upcoming-requirements/

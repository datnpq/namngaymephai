# Nhãn quyền riêng tư App Store

Điền tại App Store Connect → App Privacy. Mọi câu trả lời suy ra từ [`data-flows.md`](data-flows.md); số trong ngoặc như (dòng 9) trỏ về bảng ở đó.

Các câu trả lời dưới đây dành cho bản **có bật đăng nhập**. Phần cuối ghi những gì bỏ đi nếu chưa bật.

## Cách Apple định nghĩa, và vì sao khai như vậy

- **Thu thập (collect)** là đưa dữ liệu ra khỏi máy theo cách để mình *hoặc đối tác bên thứ ba* truy cập được lâu hơn thời gian cần để trả lời yêu cầu. Phải khai cả phần do SDK, công cụ phân tích và nội dung chạy trong web view của app thu thập.
- Toạ độ và chữ tìm kiếm gửi cho Goong/Vietmap (dòng 9, 10): mình không chứng minh được họ bỏ ngay sau khi trả kết quả, nên **khai là có thu thập**.
- **Gắn với danh tính (linked)**: dữ liệu đi kèm tài khoản, thiết bị hoặc chi tiết khác đủ để biết là của ai. Dữ liệu tài khoản và Community là có gắn. Yêu cầu tới Goong/Vietmap không mang mã tài khoản, nên khai là không gắn. Google Analytics chỉ chạy trên website: `canMeasure()` trong `src/measurement.ts` chỉ cho phép nguồn `https://namngaymephai.com`, còn app chạy ở `https://localhost` hoặc `capacitor://localhost` (theo mã nguồn, chưa kiểm bằng DebugView), nên sự kiện GA4 không nằm trong nhãn này.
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
| Contact Info → **Name** | App Functionality | Có | Tên từ Google hoặc Apple trong Firebase Auth; tên hiển thị trong D1 (dòng 1, 4, 5) |
| Contact Info → **Email Address** | App Functionality | Có | Firebase Auth giữ email (dòng 1) |
| Location → **Precise Location** | App Functionality | Có | Điểm ghim khi báo trạm mới có thể là vị trí hiện tại, lưu kèm UID (dòng 6b). Toạ độ GPS gửi Goong/Vietmap để tính đường và gợi ý địa chỉ thì không kèm tài khoản (dòng 9, 10) |
| Location → **Coarse Location** | App Functionality | Có | SDK Google Sign-In: vị trí ước chừng từ IP để chống gian lận |
| Search History → **Search History** | App Functionality | Không | Chữ tìm kiếm gửi Goong/Vietmap (dòng 10) |
| Identifiers → **User ID** | App Functionality | Có | Firebase UID trong Firestore và D1 (dòng 1, 3, 5, 6) |
| Identifiers → **Device ID** | Analytics | Có | Theo privacy manifest của GoogleSignIn 10.1.0 |
| User Content → **Photos or Videos** | App Functionality | Có | Ảnh mặt tiền quán khi yêu cầu quản lý địa điểm, lưu ở D1 kèm UID; công khai sau khi duyệt (dòng 6f) |
| User Content → **Other User Content** | App Functionality | Có | Báo cáo trạm, trạm mới, xác nhận sạc, xác nhận camping, liên kết và giờ mở cửa của quán, tên hiển thị (dòng 5, 6, 6b–6f) |
| Financial Info → **Payment Info** | App Functionality | Có | Tên cách thanh toán người dùng chọn khi xác nhận sạc (ví dụ VETC, MoMo, Thẻ, Tiền mặt), lưu kèm UID. Không có số thẻ hay số tài khoản (dòng 6d). **Chủ dự án quyết định**, xem ghi chú dưới bảng |
| Usage Data → **Other Usage Data** | Analytics | Có | Theo privacy manifest của GoogleSignIn 10.1.0 |
| Diagnostics → **Other Diagnostic Data** | Analytics | Không | Theo privacy manifest của Firebase Authentication 13.3.0 |
| Other Data → **Other Data Types** | App Functionality, Product Personalization | Có | Danh sách trạm đã lưu trên Firestore (dòng 3); dòng xe đã chọn (dòng 7); URL ảnh đại diện Google (dòng 1) |

Trạm đã lưu và dòng xe được xếp vào *Other Data Types*, không phải *Product Interaction*: app không gửi sự kiện sử dụng nào của mình. Apple chỉ cho một câu trả lời “gắn hay không” cho mỗi loại dữ liệu.

**Hai mục chủ dự án quyết định:**

- **Payment Info: đang khai.** Định nghĩa của Apple mở đầu bằng “form of payment”, còn app lưu tên cách thanh toán kèm UID. Đây chỉ là nhãn chọn sẵn, không phải thông tin tài khoản thanh toán. Nếu quyết định coi nó là Other User Content thì bỏ dòng Payment Info ở trên **và** mục `NSPrivacyCollectedDataTypePaymentInfo` trong `ios/App/App/PrivacyInfo.xcprivacy` cùng lúc.
- **Phone Number: không khai.** App không hỏi số điện thoại. Manifest của GoogleSignIn 10.1.0 có liệt kê loại này, nên báo cáo quyền riêng tư của Xcode vẫn sẽ hiện nó.

## Loại dữ liệu không khai

Phone Number (xem ghi chú trên), Physical Address, Health & Fitness, Credit Info, Other Financial Info, Sensitive Info, Contacts, Emails or Text Messages, Audio Data, Gameplay Content, Customer Support, Browsing History, Purchases, Advertising Data, Product Interaction, Crash Data, Performance Data (app không có SDK báo lỗi), Surroundings, Body.

## Điều kiện để các câu trả lời trên còn đúng

1. **Google Analytics trên website không bật Google signals và không liên kết với Google Ads.** App không chạy GA4, nhưng trang chính sách dùng chung cho cả hai.
2. **Bản iOS không gửi sự kiện Google Analytics.** Google Analytics chỉ chạy trên website: `canMeasure()` trong `src/measurement.ts` chỉ cho phép nguồn `https://namngaymephai.com`, còn app chạy ở `https://localhost` hoặc `capacitor://localhost` (theo mã nguồn, chưa kiểm bằng DebugView). Kiểm trên bản build thật trước khi nộp; nếu thấy sự kiện từ app, khai thêm Product Interaction (Analytics, không gắn) và thêm mục đích Analytics cho Coarse Location, ở cả nhãn này lẫn `PrivacyInfo.xcprivacy`.
3. **Điều khoản của Goong và Vietmap** chưa đọc được. Nếu họ cam kết không giữ dữ liệu sau khi trả kết quả, có thể bỏ Precise Location và phần App Functionality của Search History.
4. **Sign in with Apple** đã có trong bản iOS. Loại dữ liệu không đổi (Name, Email Address, User ID); email có thể là địa chỉ chuyển tiếp của Apple.
5. Khi nâng phiên bản GoogleSignIn hoặc Firebase, đọc lại privacy manifest của chúng và sửa các dòng ghi “theo privacy manifest”. Bản iOS chỉ dùng Firebase Authentication và Firebase Core gốc.

## Nếu bản phát hành chưa bật đăng nhập

- Bỏ: Name, Email Address, User ID, Photos or Videos, Payment Info, Other User Content, Other Data Types.
- Giữ: Precise Location, Search History, và các dòng ghi theo SDK (Coarse Location, Device ID, Other Usage Data, Other Diagnostic Data) chừng nào SDK còn nằm trong bản build.
- Precise Location đổi thành **không gắn** (không còn điểm ghim kèm UID). Sửa `PrivacyInfo.xcprivacy` cho khớp.

## Việc liên quan trong dự án Xcode

Thư mục `ios/` đã có. Kiểm lại:

- `Info.plist` đã có `NSLocationWhenInUseUsageDescription` (“Gần tôi”, điểm xuất phát lộ trình), `NSCameraUsageDescription` (chụp ảnh mặt tiền quán; thiếu thì app có thể thoát khi người dùng chọn “Chụp ảnh”) và `LSApplicationQueriesSchemes` = `comgooglemaps` (nhận ra Google Maps để mở chỉ đường).
- Chưa thêm `NSPhotoLibraryUsageDescription`: bộ chọn ảnh của hệ điều hành nhiều khả năng không cần, nhưng chưa kiểm được. Thử chọn ảnh từ thư viện trên iPhone thật.

- **Không** thêm `NSLocationAlwaysAndWhenInUseUsageDescription`: app không lấy vị trí khi chạy nền.
- `ios/App/App/PrivacyInfo.xcprivacy` khai dữ liệu do mã của app thu thập, khớp với bảng trên. Các dòng ghi theo SDK (Coarse Location, Device ID, Other Usage Data, Other Diagnostic Data) không nằm ở đó, vì SDK có manifest riêng. Mã Swift của app không dùng API nào thuộc nhóm “required reason” nên `NSPrivacyAccessedAPITypes` để trống. Bước quét khi tải bản build lên App Store Connect mới là phép thử cuối.

## Nguồn

- Định nghĩa và danh sách loại dữ liệu: https://developer.apple.com/app-store/app-privacy-details/
- Dữ liệu các SDK Firebase thu thập trên nền tảng Apple: https://firebase.google.com/docs/ios/app-store-data-collection
- Dữ liệu SDK Google Sign-In thu thập: https://developers.google.com/identity/sign-in/ios/app-privacy
- Khoá và giá trị của privacy manifest: https://developer.apple.com/documentation/bundleresources/describing-data-use-in-privacy-manifests
- Yêu cầu về required reason API: https://developer.apple.com/news/upcoming-requirements/

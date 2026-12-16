# Hồ sơ đưa app lên CH Play và App Store

Thư mục này chứa mọi thứ cần dán vào Play Console và App Store Connect cho app **Nằm Ngay Mé Phải** (`com.namngaymephai.app`), cùng hai trang pháp lý đã có trên web:

- `public/chinh-sach-bao-mat/` → https://namngaymephai.com/chinh-sach-bao-mat/
- `public/dieu-khoan/` → https://namngaymephai.com/dieu-khoan/

Mọi câu trả lời về dữ liệu đều suy ra từ mã nguồn tại thời điểm viết (16/12/2026). **Khi mã thay đổi cách xử lý dữ liệu, sửa `data-flows.md` trước, rồi sửa trang chính sách và hai form cho khớp.** Người duyệt app sẽ so ba thứ đó với nhau.

## Việc chủ dự án phải làm trước tiên

Hai chỗ trống dưới đây xuất hiện trong trang chính sách, trang điều khoản và các file trong thư mục này. Tìm bằng `git grep "\[\["` rồi thay hết:

| Chỗ trống | Điền gì |
| --- | --- |
| `[[OPERATOR_LEGAL_NAME]]` | Tên pháp lý của cá nhân hoặc tổ chức vận hành. Phải khớp tên nhà phát triển trên hai cửa hàng. |
| `[[CONTACT_EMAIL]]` | Email nhận câu hỏi về dữ liệu và hỗ trợ. Phải có người đọc thật. |

Hai chỗ trống nữa chỉ nằm trong `templates/` và chỉ cần khi làm liên kết mở thẳng vào app:

| Chỗ trống | Điền gì |
| --- | --- |
| `[[ANDROID_SHA256_FINGERPRINT]]` | Dấu vân tay SHA-256 của khoá *App signing*, lấy ở Play Console → Release → Setup → App signing. |
| `[[APPLE_TEAM_ID]]` | Application Identifier Prefix (Team ID) của App ID trên developer.apple.com. |

Hai trang pháp lý do AI soạn dựa trên mã nguồn. Nên nhờ người có chuyên môn pháp lý đọc lại trước khi công bố, nhất là phần trẻ em, phần giới hạn trách nhiệm và việc có cần ghi luật áp dụng hay không (hiện chưa ghi).

## Các file

| File | Nội dung |
| --- | --- |
| [`data-flows.md`](data-flows.md) | Bảng dòng dữ liệu rút từ mã nguồn. Là gốc của mọi khai báo. |
| [`play-listing.md`](play-listing.md) | Tên, mô tả ngắn, mô tả đầy đủ cho CH Play (Việt + Anh). |
| [`app-store-listing.md`](app-store-listing.md) | Tên, phụ đề, promotional text, mô tả, từ khoá cho App Store (Việt + Anh). |
| [`play-data-safety.md`](play-data-safety.md) | Câu trả lời cho form Data safety. |
| [`app-store-privacy.md`](app-store-privacy.md) | Câu trả lời cho nhãn quyền riêng tư App Store. |
| [`content-rating.md`](content-rating.md) | Ghi chú xếp hạng nội dung và độ tuổi. |
| [`screenshots.md`](screenshots.md) | Danh sách ảnh cần chụp và kích thước bắt buộc. |
| [`release-checklist.md`](release-checklist.md) | Việc phải xong trước khi nộp, gồm các điểm dễ bị từ chối. |
| [`templates/`](templates/README.md) | Mẫu `assetlinks.json` và `apple-app-site-association`, kèm hướng dẫn. |
| [`check-listing.mjs`](check-listing.mjs) | Kiểm tra giới hạn độ dài của mọi đoạn văn bản listing. |

Sau khi sửa câu chữ listing, chạy:

```bash
node docs/store/check-listing.mjs
```

## Nguồn đã đối chiếu (ngày 16/12/2026)

Quy định cửa hàng thay đổi thường xuyên. Mở lại các trang này trước khi nộp.

**Apple**

- Kích thước ảnh chụp màn hình: https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications
- Giới hạn tên và phụ đề (30 ký tự): https://developer.apple.com/help/app-store-connect/reference/app-information/app-information
- Promotional text (170 ký tự), mô tả (4000), từ khoá (100 byte): https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information
- App Review Guidelines (1.2, 4.2, 4.8, 5.1.1, 5.1.5): https://developer.apple.com/app-store/review/guidelines/
- Xoá tài khoản trong app: https://developer.apple.com/support/offering-account-deletion-in-your-app/
- Nhãn quyền riêng tư: https://developer.apple.com/app-store/app-privacy-details/
- Xếp hạng độ tuổi: https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions
- Yêu cầu sắp áp dụng (Xcode 26, privacy manifest): https://developer.apple.com/news/upcoming-requirements/
- Associated Domains và file `apple-app-site-association`: https://developer.apple.com/documentation/xcode/supporting-associated-domains

**Google Play**

- Giới hạn tên (30), mô tả ngắn (80), mô tả đầy đủ (4000): https://support.google.com/googleplay/android-developer/answer/9859152
- Ảnh, biểu tượng, feature graphic: https://support.google.com/googleplay/android-developer/answer/9866151
- Form Data safety: https://support.google.com/googleplay/android-developer/answer/10787469
- Yêu cầu xoá tài khoản: https://support.google.com/googleplay/android-developer/answer/13327111
- Target API level: https://support.google.com/googleplay/android-developer/answer/11926878
- Thử nghiệm kín 12 người trong 14 ngày với tài khoản cá nhân mới: https://support.google.com/googleplay/android-developer/answer/14151465
- Chính sách User Data: https://support.google.com/googleplay/android-developer/answer/9888076
- Digital Asset Links: https://developer.android.com/training/app-links/configure-assetlinks
- Chính sách nội dung do người dùng tạo, chính sách quyền vị trí: **chưa đối chiếu**, xem mục cuối

**Firebase, Google Analytics, Cloudflare**

- Dữ liệu các SDK Firebase thu thập (Android): https://firebase.google.com/docs/android/play-data-disclosure
- Dữ liệu các SDK Firebase thu thập (Apple): https://firebase.google.com/docs/ios/app-store-data-collection
- Quyền riêng tư và lưu giữ của Firebase: https://firebase.google.com/support/privacy
- Dữ liệu Google Analytics 4 thu thập mặc định: https://support.google.com/analytics/answer/12017362
- File `_headers` của Cloudflare Pages: https://developers.cloudflare.com/pages/configuration/headers/

**Chưa đối chiếu được**

- Bộ câu hỏi xếp hạng nội dung IARC của Play và mức tuổi Apple sẽ gán: chỉ thấy được khi điền trong console.
- Chính sách quyền vị trí và chính sách nội dung do người dùng tạo của Play (các trang riêng), và điều khoản lưu dữ liệu của Goong, Vietmap.
- Tên chính xác của các lựa chọn trong form Data safety (ví dụ mục “tạo tài khoản”): ghi theo trí nhớ về giao diện console.
- Trang Apple không nói rõ `Content-Type` phải có của file `apple-app-site-association`; mẫu đề xuất `application/json`.
- Hướng dẫn Capacitor về deep link được tra cho bản hiện hành; tài liệu riêng cho Capacitor 9 chưa có trong nguồn tra cứu.
- Không có gì trong thư mục này được thử trên console thật hay trên máy thật.

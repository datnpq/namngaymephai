# Mẫu file liên kết app với website

Hai file này cho phép liên kết `https://namngaymephai.com/app/?station=…` mở thẳng trong app đã cài (Android App Links, iOS Universal Links). Chúng là **mẫu**, cố ý không đặt trong `public/`: đưa lên web khi còn chỗ trống là công bố một file sai.

Không bắt buộc phải có để nộp app. Thiếu chúng thì liên kết chia sẻ vẫn mở bằng trình duyệt như hiện nay.

| Mẫu | Đặt tại (khi đã điền) | Chỗ trống |
| --- | --- | --- |
| `assetlinks.json.template` | `public/.well-known/assetlinks.json` | `[[ANDROID_SHA256_FINGERPRINT]]` |
| `apple-app-site-association.template` | `public/.well-known/apple-app-site-association` (không có đuôi file) | `[[APPLE_TEAM_ID]]` |

## Chỉ riêng file này thì chưa đủ

Mỗi nền tảng cần ba phần. Hiện repo chưa có phần nào:

1. **File trên website** (hai mẫu ở đây).
2. **Khai báo trong app.**
   - Android: thêm vào `<activity>` trong `android/app/src/main/AndroidManifest.xml` một `intent-filter` có `android:autoVerify="true"`, action `VIEW`, category `DEFAULT` và `BROWSABLE`, `<data android:scheme="https" android:host="namngaymephai.com" android:pathPrefix="/app" />`. Manifest hiện chỉ có filter `MAIN`/`LAUNCHER`.
   - iOS: trong Xcode, Signing & Capabilities → thêm Associated Domains → `applinks:namngaymephai.com`. Chưa có thư mục `ios/`.
3. **Mã nhận liên kết.** Khi app mở bằng một liên kết, WebView không tự chuyển tới địa chỉ đó. Cần nghe sự kiện `appUrlOpen` của plugin `@capacitor/app` (chưa cài) rồi đưa `?station=` vào app. Xem hướng dẫn của Capacitor trước khi viết: https://capacitorjs.com/docs/guides/deep-links

## Android: `assetlinks.json`

- Lấy dấu vân tay SHA-256 ở **Play Console → Release → Setup → App signing**, mục *App signing key certificate*. Trang đó có sẵn đoạn JSON để chép. Khi dùng Play App Signing, dấu vân tay lấy bằng `keytool` từ keystore trên máy là của khoá **upload**, thường không khớp với bản người dùng cài.
- Muốn bản debug cũng mở được liên kết thì thêm dấu vân tay của khoá debug vào cùng mảng `sha256_cert_fingerprints`.
- Định dạng: 32 cặp hex viết hoa, cách nhau bằng dấu hai chấm.
- File phải trả về qua HTTPS, `Content-Type: application/json`, không chuyển hướng (301/302).

## iOS: `apple-app-site-association`

- `[[APPLE_TEAM_ID]]` là *Application Identifier Prefix* của App ID, thường chính là Team ID 10 ký tự. Xem ở developer.apple.com → Certificates, Identifiers & Profiles → Identifiers → `com.namngaymephai.app`.
- Tên file không có đuôi, không chuyển hướng, HTTPS với chứng chỉ hợp lệ.
- Vì không có đuôi, Cloudflare Pages không tự đoán được kiểu nội dung. Thêm vào `public/_headers` (file này chưa có trong repo):

  ```
  /.well-known/apple-app-site-association
    Content-Type: application/json
  ```

- Thiết bị không tải file từ máy chủ của mình mà qua CDN của Apple. CDN lấy file trong vòng 24 giờ, thiết bị kiểm tra lại khoảng mỗi tuần một lần, nên sửa file xong chưa thấy tác dụng ngay.
- Mẫu chỉ khớp `/app/*`. Trang chủ, trang chính sách, điều khoản và xoá tài khoản vẫn mở bằng trình duyệt, đúng ý.

## Kiểm tra sau khi đưa lên web

```bash
curl -sI https://namngaymephai.com/.well-known/assetlinks.json
curl -sI https://namngaymephai.com/.well-known/apple-app-site-association
```

Cả hai phải trả `200` và `content-type: application/json`, không có `location:`. Cũng kiểm rằng `npm run build` có chép thư mục `.well-known` vào `dist/` và service worker không chặn hai đường dẫn này.

Với Android, kiểm thêm bằng API của Google:

```
https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://namngaymephai.com&relation=delegate_permission/common.handle_all_urls
```

## Nguồn

- Android: https://developer.android.com/training/app-links/configure-assetlinks
- Apple: https://developer.apple.com/documentation/xcode/supporting-associated-domains
- Capacitor: https://capacitorjs.com/docs/guides/deep-links
- Cloudflare Pages `_headers`: https://developers.cloudflare.com/pages/configuration/headers/

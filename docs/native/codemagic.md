# Build iOS trên Codemagic

Codemagic cho máy macOS M2 miễn phí 500 phút/tháng (gói cá nhân, reset ngày 1 hằng tháng).
Cấu hình nằm ở `codemagic.yaml` ở gốc repo, có hai workflow, cả hai chỉ chạy khi bấm tay.

## 1. `ios-build`: thử build, không cần tài khoản Apple

1. Đăng ký tại codemagic.io bằng GitHub, cấp quyền đọc repo `datnpq/namngaymephai`.
2. Add application → chọn repo → loại project: **Other**. Codemagic tự đọc `codemagic.yaml`.
3. Start new build → workflow **iOS build (Simulator, không ký)**.

Kết quả giống job GitHub `iOS build check`: biên dịch được cho iPhone Simulator, chưa ký,
chưa cài được lên iPhone thật. Mỗi lần chạy tốn khoảng 5–10 phút.

## 2. `ios-testflight`: ký số và đẩy lên TestFlight

Cần làm một lần:

1. **Apple Developer** (developer.apple.com → Identifiers): App ID `com.namngaymephai.app`
   bật **Sign in with Apple** và **Associated Domains** (app có hai entitlement này trong
   `ios/App/App/App.entitlements`).
2. **App Store Connect**: tạo app mới với bundle ID trên. Ghi lại **Apple ID** (dãy số trong
   App Information).
3. **App Store Connect → Users and Access → Integrations → App Store Connect API**: tạo khóa
   quyền **App Manager**, tải file `.p8` (chỉ tải được một lần), ghi Issuer ID và Key ID.
4. **Codemagic → Team settings → Integrations → Developer Portal**: thêm khóa trên, đặt tên
   **`nnmp-asc`** (đúng tên trong `codemagic.yaml`).
5. **Codemagic → app → Environment variables**, nhóm **`nnmp_ios`**:
   - `IOS_GOOGLE_SERVICE_PLIST` (Secret): base64 của `ios/App/App/GoogleService-Info.plist`.
     Trên Windows (Git Bash): `base64 -w0 ios/App/App/GoogleService-Info.plist`
   - `APP_STORE_APPLE_ID`: Apple ID số ở bước 2.
   - Các biến `VITE_*` giống `.env.local` (cấu hình Firebase, khóa bản đồ,
     `VITE_ENABLE_LOGIN=1`). Đây là cấu hình phía client, vốn đã nằm trong bundle web.
6. Chạy workflow **iOS → TestFlight (ký số)**. Codemagic tự tạo chứng chỉ phân phối và
   provisioning profile qua API key, build Release (bước kiểm tra cấu hình Google trong Xcode
   sẽ chặn nếu thiếu plist thật), rồi tải IPA lên TestFlight.

Số build lấy từ TestFlight cộng 1; số phiên bản lấy từ `package.json`.
Bản tải lên chỉ để thử nội bộ (`submit_to_testflight: false`), chưa gửi Apple duyệt.

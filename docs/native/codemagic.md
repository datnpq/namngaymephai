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

Đã có sẵn (tài khoản Apple Developer của REALITECH COMPANY LIMITED, Team ID `34U8G5UHPY`):

- App ID `com.namngaymephai.app` đã bật Sign in with Apple và Associated Domains.
- App "Nằm Ngay Mé Phải" trên App Store Connect, Apple ID `6850293713` (đã ghi trong `codemagic.yaml`).
- Khóa API App Store Connect "Codemagic Nam Ngay Me Phai" (quyền App Manager). Issuer ID và Key ID
  xem ở App Store Connect → Users and Access → Integrations. File `.p8` chỉ tải được một lần; giữ
  ngoài repo, sao lưu chỗ an toàn, không bao giờ commit.

Còn phải làm:

4. **Codemagic → Team settings → Integrations → Developer Portal**: thêm khóa trên (Issuer ID,
   Key ID, tải file `.p8`), đặt tên **`nnmp-asc`** (đúng tên trong `codemagic.yaml`).
5. **Codemagic → app → Environment variables**, nhóm **`nnmp_ios`**:
   - `IOS_GOOGLE_SERVICE_PLIST` (Secret): base64 của `ios/App/App/GoogleService-Info.plist`.
     Trên Windows (Git Bash): `base64 -w0 ios/App/App/GoogleService-Info.plist`
   - Các biến `VITE_*` giống `.env.local` (cấu hình Firebase, khóa bản đồ,
     `VITE_ENABLE_LOGIN=1`). Đây là cấu hình phía client, vốn đã nằm trong bundle web.
6. Chạy workflow **iOS → TestFlight (ký số)**. Codemagic tự tạo chứng chỉ phân phối và
   provisioning profile qua API key, build Release (bước kiểm tra cấu hình Google trong Xcode
   sẽ chặn nếu thiếu plist thật), rồi tải IPA lên TestFlight.

Số build lấy từ TestFlight cộng 1; số phiên bản lấy từ `package.json`.
Bản tải lên chỉ để thử nội bộ (`submit_to_testflight: false`), chưa gửi Apple duyệt.

# App iOS (Capacitor 9 + Swift Package Manager)

> **Trạng thái:** thư mục `ios/` được tạo và chỉnh tay trên Windows, nơi không có Xcode.
> Job iOS build check đã chạy xanh trên `main` ngày 27/12/2026 (bản Simulator, không ký). Các thay đổi sau đó phải chờ job chạy lại.
> Chỉ coi một bản là "build được" sau khi job **iOS build check** (`.github/workflows/ios.yml`) chạy xanh,
> và chỉ coi là "chạy được" sau khi mở trên máy thật hoặc Simulator.

## Đã có gì trong repo

| Hạng mục | Ở đâu | Ghi chú |
| --- | --- | --- |
| Dự án Xcode | `ios/App/App.xcodeproj` | Tạo bằng `npx cap add ios` (mẫu SPM, SwiftUI `App.swift`), iOS tối thiểu 16.0, bundle ID `com.namngaymephai.app` |
| Tên hiển thị | `Info.plist` → `CFBundleDisplayName` | "Nằm Ngay Mé Phải", vùng mặc định `vi` |
| Quyền vị trí | `Info.plist` → `NSLocationWhenInUseUsageDescription` | Giải thích nút "Gần tôi" và điểm xuất phát của lộ trình |
| Quyền camera | `Info.plist` → `NSCameraUsageDescription` | Bộ chọn ảnh của form "Địa điểm của tôi" có thể mở camera; thiếu khoá này app có thể thoát |
| Nhận ra Google Maps | `Info.plist` → `LSApplicationQueriesSchemes` = `comgooglemaps` | Có Google Maps thì chỉ đường mở Google Maps, không có thì mở Apple Maps |
| Privacy manifest | `ios/App/App/PrivacyInfo.xcprivacy` | Phải khớp `docs/store/app-store-privacy.md`; nằm trong Copy Bundle Resources |
| Khai báo mã hoá | `Info.plist` → `ITSAppUsesNonExemptEncryption = false` | App chỉ dùng HTTPS của hệ điều hành, khỏi phải trả lời mỗi lần nộp bản |
| URL scheme cho Google | `Info.plist` → `CFBundleURLTypes` = `$(GOOGLE_REVERSED_CLIENT_ID)` | Giá trị nằm ở build setting của target `App`, hiện là giá trị giữ chỗ (xem bước 2) |
| Google Sign-In SDK | `capacitor.config.ts` → `experimental.ios.spm` | Plugin `@capacitor-firebase/authentication` 9 chỉ kéo SDK Google khi bật trait `Google`, cần Swift tools 6.1 (Xcode 16.3+) |
| Entitlements | `ios/App/App/App.entitlements` | Sign in with Apple (`Default`) và Associated Domains `applinks:namngaymephai.com` |
| Icon | `Assets.xcassets/AppIcon.appiconset` | 1024px, RGB không alpha, phóng từ `public/icons/pwa-512.png` trên nền `#fff6e5` |
| Màn hình mở app | `LaunchScreen.storyboard` + `Splash.imageset` | Nền `#f7f4ee`, tô mì ở giữa |
| Scheme dùng chung | `App.xcodeproj/xcshareddata/xcschemes/App.xcscheme` | Để `xcodebuild -scheme App` chạy được trên CI |
| Kiểm tra biên dịch | `.github/workflows/ios.yml` | Máy macOS, build cho Simulator, tắt ký |

Tạo lại icon và ảnh mở app: `python ios/tools/generate-assets.py` (cần Pillow). Ảnh gốc chỉ có 512px nên icon 1024px hơi mềm;
nếu có bản vẽ gốc lớn hơn, hãy thay `AppIcon-512@2x.png` bằng file 1024×1024 **không có kênh alpha**.

Không commit (đã có trong `.gitignore`): `ios/App/App/GoogleService-Info.plist`, `ios/App/App/public`,
`ios/App/CapApp-SPM/symlinks`, `Pods`, `build`, `DerivedData`, `xcuserdata`.

## Những việc chủ dự án phải tự làm

### 1. Cho CI chạy

Push nhánh này lên GitHub rồi xem tab **Actions → iOS build check** (hoặc bấm **Run workflow**).
Job tự tạo một `GoogleService-Info.plist` giả để biên dịch, nên không cần secret nào.
Nếu job đỏ, tải artifact `xcodebuild-logs` và sửa theo log trước khi làm các bước dưới.

### 2. Firebase (đăng nhập Google)

1. Firebase console → Project settings → **Add app → iOS**, bundle ID `com.namngaymephai.app`.
2. Tải `GoogleService-Info.plist`, đặt vào `ios/App/App/GoogleService-Info.plist`.
   File đã được khai báo sẵn trong dự án Xcode (hiện màu đỏ cho tới khi có file); **thiếu file thì Xcode báo lỗi build**.
   File này bị gitignore vì repo công khai, đừng commit.
3. Mở file đó, chép giá trị `REVERSED_CLIENT_ID` (dạng `com.googleusercontent.apps.1234-abcd`).
   Trong Xcode: target **App → Build Settings → User-Defined → `GOOGLE_REVERSED_CLIENT_ID`**, dán vào cho cả Debug và Release
   (hoặc sửa hai dòng `GOOGLE_REVERSED_CLIENT_ID` trong `project.pbxproj`). Giá trị này không phải bí mật, commit được.
   Để nguyên giá trị giữ chỗ thì bấm đăng nhập Google sẽ lỗi hoặc làm app thoát.
4. Firebase console → Authentication → Sign-in method: bật **Google** (đã bật cho web) và **Apple**.

Build phase **Check Google sign-in config** (`ios/App/scripts/check-google-config.sh`) làm bản **Release** (Archive, Profile)
dừng với lỗi nếu `GOOGLE_REVERSED_CLIENT_ID` trống hoặc còn giá trị giữ chỗ, hay thiếu `GoogleService-Info.plist`; bản Debug
(Run, CI) bỏ qua. `npx cap sync` không đụng `project.pbxproj`, nhưng `npx cap add ios` tạo lại dự án sẽ làm mất phase này,
và nếu `npx cap migrate` bật `ENABLE_USER_SCRIPT_SANDBOXING` thì phải thêm plist vào Input Files của phase.

`AppDelegate.swift` không cần thêm `application(_:open:options:)` như tài liệu cũ của plugin: mẫu Capacitor 9 nhận URL qua
`.onOpenURL` trong `App.swift` rồi phát `capacitorOpenURL` cho plugin.

### 3. Apple Developer

1. Cần tài khoản Apple Developer trả phí (tài khoản miễn phí không dùng được Sign in with Apple và Associated Domains).
2. Trong Xcode: target **App → Signing & Capabilities**, chọn Team. Với "Automatically manage signing", Xcode tự đăng ký
   App ID `com.namngaymephai.app` kèm hai capability đã khai trong `App.entitlements`.
3. Sign in with Apple: App Store yêu cầu có khi app cho đăng nhập bằng Google (Guideline 4.8).
   Entitlement, nút "Đăng nhập bằng Apple" và `apple.com` trong `providers` của `capacitor.config.ts` đều đã có.
   Các bước còn lại trên Apple Developer và Firebase: xem [`apple-signin.md`](apple-signin.md).
4. Associated Domains: để link `https://namngaymephai.com/app/?station=…` mở thẳng app, site phải trả file
   `https://namngaymephai.com/.well-known/apple-app-site-association` (JSON, không đuôi, `Content-Type: application/json`):

   ```json
   {
     "applinks": {
       "details": [
         { "appIDs": ["<TEAM_ID>.com.namngaymephai.app"], "components": [{ "/": "/app/*" }] }
       ]
     }
   }
   ```

   File này chưa có trong repo (cần Team ID, và nằm ở `public/`, ngoài phạm vi phần iOS). Phía web cũng chưa xử lý sự kiện
   mở link trong app. Chưa có file thì app vẫn chạy bình thường, chỉ là link mở bằng Safari.

### 4. Build và chạy trên Mac

```bash
# Node >= 24, Xcode 16.3 trở lên
npm ci
npm run build:native        # build web vào dist-native/ rồi `cap sync` cho android và ios
npx cap open ios            # mở ios/App/App.xcodeproj
```

Trong Xcode chọn một Simulator hoặc iPhone rồi bấm Run. Lần đầu Xcode tải Firebase và GoogleSignIn qua SPM, mất vài phút.
Sau lần build đầu, hãy commit `ios/App/App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved`
để các máy dùng cùng phiên bản thư viện.

Mỗi lần sửa code web: `npm run build:native` rồi Run lại. Đừng trỏ Capacitor vào `dist/`.

### 5. Cần thử tay trước khi nộp

- Mở app: màn hình mở nền kem có tô mì, không còn logo Capacitor; bản đồ hiện và tải được trạm.
- "Gần tôi": hộp xin quyền hiện đúng câu tiếng Việt, cho phép rồi bản đồ nhảy về vị trí.
- Đăng nhập Google: mở màn hình Google, quay lại app đã đăng nhập, lưu trạm đồng bộ được, gọi `/api/me` không lỗi CORS.
- Đăng nhập Apple: cả khi cho và không cho tên, cả khi ẩn email.
- Đăng xuất rồi đăng nhập lại.
- Form nhận quán ("Địa điểm của tôi"): thử "Chụp ảnh" và chọn từ thư viện, app không được thoát.
- Chỉ đường: thử cả khi máy có và không có Google Maps.
- iPad và xoay ngang (dự án đang bật cả iPhone lẫn iPad; nếu không muốn hỗ trợ iPad, đổi `TARGETED_DEVICE_FAMILY` thành `1`).
- Số phiên bản: `MARKETING_VERSION` đang là `1.0`, `CURRENT_PROJECT_VERSION` là `1`; tăng build number mỗi lần tải lên TestFlight.
- App Store Connect: tạo app, khai báo quyền riêng tư theo `docs/store/app-store-privacy.md` (Google Analytics không chạy trong app: theo mã nguồn, chưa kiểm bằng DebugView), ảnh chụp màn hình iPhone và iPad.

## Ghi chú kỹ thuật

- `npx cap add ios` và `npx cap sync ios` chạy được trên Windows (chỉ chép file và viết `Package.swift`), nên
  `npm run build:native` trên Windows giờ sync luôn cả `ios/`. Phần cần Mac là Xcode: tải package, biên dịch, ký, chạy.
- `ios/App/CapApp-SPM/Package.swift` do Capacitor CLI viết lại mỗi lần sync, đừng sửa tay. Muốn đổi trait hay phiên bản
  Swift tools thì sửa `experimental.ios.spm` trong `capacitor.config.ts`.
- `ios/App/CapApp-SPM/symlinks/capacitor-ios` là symlink tới `node_modules/@capacitor/ios`, được tạo lại khi sync và không
  commit. Vì vậy **phải chạy `npm ci` và `npx cap sync ios` trước khi mở Xcode** trên máy mới.
- Thiếu `GoogleService-Info.plist` trong bundle thì plugin chỉ ghi log và không khởi tạo Firebase (không làm app thoát),
  nhưng đăng nhập sẽ không hoạt động.
- Plugin 9 không hỗ trợ CocoaPods; đừng chuyển dự án sang `--packagemanager CocoaPods`.

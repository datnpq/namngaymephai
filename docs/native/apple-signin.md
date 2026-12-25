# Đăng nhập bằng Apple (app iOS)

App Store (guideline 4.8) yêu cầu: app đã có đăng nhập Google thì phải có thêm một cách đăng nhập
tương đương cho phép ẩn email, tức là **Sign in with Apple**. Phần code đã xong; tài liệu này ghi lại
code làm gì và các bước **chủ dự án phải tự làm** trên Apple Developer, Xcode và Firebase console.

## Code làm gì

- `src/firebase.ts` → `signInWithApple()`:
  1. Gọi `FirebaseAuthentication.signInWithApple({ skipNativeAuth: true })` của
     `@capacitor-firebase/authentication` (v9) để mở màn hình Apple gốc của iOS.
  2. Plugin tự tạo nonce, gửi bản băm SHA-256 cho Apple, rồi trả về `credential.idToken` và
     `credential.nonce` (nonce gốc).
  3. Đăng nhập Firebase JS SDK bằng
     `new OAuthProvider('apple.com').credential({ idToken, rawNonce })` + `signInWithCredential`.
     Nhờ vậy `getIdToken()` và API Community (`/api/*`) chạy y như với Google, máy chủ không phải đổi gì.
  4. Apple chỉ đưa tên ở **lần cấp quyền đầu tiên** và tên không nằm trong ID token. Nếu có tên, app ghi
     vào hồ sơ Firebase (`updateProfile`) rồi làm mới token trước khi báo "đã đăng nhập".
- `src/hooks/useAuth.ts`: `signIn()` trong app iOS mở hộp chọn **Apple / Google**; mọi nút đăng nhập
  (thanh trên, báo cáo trạm, Xe của tôi) đều đi qua hộp này. Web và Android vẫn đăng nhập Google thẳng
  như cũ. Sự kiện Analytics `login` chỉ mang `method: 'Apple'` hoặc `'Google'`.
- `src/components/AccountButton.tsx`: vẽ hộp chọn. Nút Apple nền đen, logo Apple, chữ
  "Đăng nhập bằng Apple", đứng trên và to bằng nút Google (theo Human Interface Guidelines).
- `capacitor.config.ts`: `providers: ['google.com', 'apple.com']`. Trên iOS, plugin chỉ bật bộ xử lý
  Apple khi có `apple.com` trong danh sách này.
- Nút Apple **chỉ hiện khi `nativePlatform === 'ios'`**. Web và Android không đổi.

Người dùng Apple có thể không có tên và không bao giờ có ảnh đại diện:

- Tên dự phòng trong app là "Tài khoản Apple", ảnh thay bằng biểu tượng người.
- Biệt danh Community do máy chủ tạo từ tên trong token; không có tên thì là "Phượt thủ"
  (`defaultNickname` trong `src/community/rules.ts`). Người dùng đổi được trong hồ sơ.
- Email ẩn dạng `…@privaterelay.appleid.com` không được dùng hay hiển thị ở đâu cả.

## Việc chủ dự án phải làm

Cần máy Mac có Xcode và tài khoản Apple Developer (trả phí).

### 1. Tạo dự án iOS (một lần)

```bash
npm run build:native        # tạo dist-native/
npx cap add ios             # cần Node >= 24
npx cap sync ios
```

### 2. Apple Developer: bật Sign in with Apple cho App ID

1. Vào <https://developer.apple.com/account/resources/identifiers/list>.
2. Mở (hoặc tạo) App ID có Bundle ID **`com.namngaymephai.app`**.
3. Tích **Sign in with Apple** → chọn *Enable as a primary App ID* → Save.
4. Nếu đã có provisioning profile cho App ID này thì tạo lại (Xcode "Automatically manage signing" tự làm).

### 3. Xcode: thêm capability

1. `npx cap open ios`.
2. Chọn target **App** → tab **Signing & Capabilities** → chọn đúng Team.
3. Bấm **+ Capability** → thêm **Sign in with Apple**.
   Xcode tạo file `App.entitlements` có khoá `com.apple.developer.applesignin`; file này commit được.

### 4. Firebase console

1. **Project settings → Your apps**: thêm app iOS với Bundle ID `com.namngaymephai.app` (nếu chưa có).
   Tải `GoogleService-Info.plist`, kéo vào target App trong Xcode.
   **Không commit file này** (repo công khai), giống `google-services.json` của Android.
2. **Authentication → Sign-in method → Add new provider → Apple → Enable → Save.**
   Theo tài liệu Firebase, app chỉ chạy trên nền tảng Apple thì **để trống** Services ID, Apple Team ID,
   private key và key ID.
3. Đăng nhập Google trong app iOS cần thêm `REVERSED_CLIENT_ID` (lấy trong `GoogleService-Info.plist`)
   vào URL Types của target App. Xem https://github.com/capawesome-team/capacitor-firebase/blob/main/packages/authentication/docs/setup-google.md

### 5. Services ID và key: khi nào mới cần

Chỉ cần tạo **Services ID** + **Sign in with Apple private key** (Apple Developer → Identifiers / Keys)
và điền vào Firebase khi:

- muốn có nút Apple trên **web hoặc Android** (luồng OAuth qua trình duyệt), hoặc
- **xoá tài khoản** có thu hồi quyền Apple (code đã có, xem mục "Xoá tài khoản"). **Phải điền trước khi nộp App Store.**

Khi tạo Services ID, Return URL là `https://<FIREBASE_PROJECT_ID>.firebaseapp.com/__/auth/handler`.
File key `.p8` là bí mật: chỉ dán vào Firebase console, **không** đưa vào repo hay `wrangler.jsonc`.

### 6. Thử trên máy thật

Sign in with Apple cần máy đã đăng nhập Apple ID (Simulator cũng được nhưng hay lỗi, nên thử máy thật).

- [ ] Bấm nút đăng nhập → hiện hộp chọn, nút Apple đứng trên nút Google.
- [ ] Chọn Apple → màn hình Apple gốc → chọn **Ẩn email của tôi** → vào được hồ sơ Community.
- [ ] Đóng màn hình Apple giữa chừng → không hiện thông báo lỗi.
- [ ] Tắt hẳn app, mở lại → vẫn đăng nhập.
- [ ] Đăng xuất → đăng nhập lại bằng Apple → vẫn là hồ sơ cũ (điểm, trạm đã lưu).
- [ ] Lưu một trạm, gửi một báo cáo trạm → máy chủ nhận (không lỗi 401).
- [ ] Firebase console → Authentication → Users: thấy người dùng có provider `apple.com`.

Muốn thử lại "lần đầu tiên" (Apple chỉ đưa tên một lần): trên iPhone vào **Cài đặt → [tên bạn] →
Đăng nhập & Bảo mật → Đăng nhập bằng Apple** → chọn app → **Ngừng sử dụng Apple ID**, và xoá người dùng
đó trong Firebase console.

Lỗi hay gặp:

| Hiện tượng | Nguyên nhân thường gặp |
| --- | --- |
| Bấm Apple không có gì xảy ra / lỗi 1000 | Thiếu capability trong Xcode hoặc App ID chưa bật Sign in with Apple |
| `auth/operation-not-allowed` | Chưa bật provider Apple trong Firebase |
| `auth/invalid-credential` | Bundle ID của app khác với app iOS đã đăng ký trong Firebase, hoặc nonce sai |
| "Email này đã gắn với một cách đăng nhập khác" | Email Apple trùng với tài khoản Google cũ (Firebase mặc định một tài khoản cho mỗi email). Người dùng đăng nhập bằng Google |

## Còn thiếu / cần cân nhắc

- **Xoá tài khoản** (guideline 5.1.1(v)): `src/accountDeletion.ts` luôn mở lại màn hình Apple để lấy
  `authorizationCode` mới, xoá dữ liệu, rồi `src/native/appleRevoke.ts` gọi `accounts:revokeToken` giống
  Firebase iOS SDK trước khi xoá người dùng. Thu hồi hỏng thì vẫn xoá và app chỉ cách tự gỡ trong Cài đặt.
  **Chưa thử trên máy thật.** Cần điền Services ID, Team ID, key ID và khoá Apple trong Firebase (mục 5) thì
  thu hồi mới chạy. Kiểm: xoá xong, app không còn trong Cài đặt → tên bạn → Đăng nhập bằng Apple.
- **Biệt danh từ tên Apple**: plugin ghép tên theo kiểu "Tên Họ", còn `defaultNickname` lấy chữ cuối
  (hợp với tên Google kiểu "Họ Tên"). Người dùng Apple có chia sẻ tên có thể nhận biệt danh là họ của
  mình (ví dụ "Nguyễn"). Họ tự đổi được trong hồ sơ; muốn đẹp hơn thì chỉnh ở máy chủ.
- Nếu sau này gửi email cho người dùng qua Firebase Auth thì phải đăng ký tên miền gửi thư với
  Apple private email relay. Hiện app không gửi email nào.

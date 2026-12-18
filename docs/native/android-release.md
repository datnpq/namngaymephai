# Phát hành bản Android (Google Play)

Tài liệu cho người giữ tài khoản Google Play và Firebase của **Nằm Ngay Mé Phải**
(app ID `com.namngaymephai.app`). Phần build đã tự động; phần tạo khoá, Play Console và
Firebase phải do chủ dự án tự làm vì cần tài khoản và mật khẩu thật.

## 1. Build file AAB

Yêu cầu trên máy build:

- Node ≥ 24 cho Capacitor CLI. Trên máy Windows này, trong Git Bash:
  `export PATH="/c/ProgramData/nvm/v24.23.0:$PATH"`
- JDK và Android SDK. Script tự tìm ở vị trí mặc định của Android Studio nếu chưa đặt
  `JAVA_HOME` / `ANDROID_HOME`.
- `android/app/google-services.json` (tải từ Firebase console, đã gitignore). Thiếu file này
  vẫn build được nhưng đăng nhập Google không chạy, script sẽ cảnh báo.
- `android/keystore.properties` để ký (mục 3). Thiếu hoặc sai file này (thiếu khoá, `storeFile` không tồn tại)
  thì `bundleRelease` / `assembleRelease` dừng và báo lỗi, không bao giờ ra AAB chưa ký. Bản debug
  (`assembleDebug`, chạy từ Android Studio) không bị ảnh hưởng.

Lệnh:

```bash
npm run android:bundle                 # build:native + bundleRelease
npm run android:bundle -- --build 1    # build lại cùng versionName, versionCode +1
node scripts/android-release.mjs       # chỉ bundleRelease (đã chạy build:native trước đó)
npm run android:version                # in versionName / versionCode sẽ dùng
```

Kết quả: `android/app/build/outputs/bundle/release/app-release.aab`.

Vẫn có thể build bằng Android Studio hoặc `cd android && ./gradlew bundleRelease`; Gradle tự
đọc phiên bản và keystore theo cùng quy tắc, không cần Node ở bước này.

## 2. Quy tắc phiên bản

- `versionName` = `version` trong `package.json` (hiện là nguồn duy nhất, dùng chung với web).
  Phải có dạng `X.Y.Z`, không hậu tố kiểu `-beta`.
- `versionCode = major × 1.000.000 + minor × 10.000 + patch × 100 + build`

| package.json | build | versionCode |
| --- | --- | --- |
| 1.1.0 | 0 | 1010000 |
| 1.1.0 | 2 | 1010002 |
| 1.2.3 | 0 | 1020300 |
| 2.0.0 | 0 | 2000000 |

- `build` (0..99) dành cho việc build lại cùng một `versionName`. Google Play không cho dùng lại
  một `versionCode` đã tải lên, kể cả khi bản đó chưa phát hành, nên mỗi lần tải lại phải tăng
  `build` (`--build <n>`, `-PnnmpBuildNumber=<n>` hoặc biến môi trường `NNMP_BUILD_NUMBER`)
  hoặc tăng `version` trong `package.json`.
- Giới hạn: major 1..2099, minor và patch 0..99 (Play giới hạn `versionCode` tối đa 2.100.000.000).
  Vượt giới hạn (hoặc `version` / số build sai dạng) thì build release dừng và báo lỗi. Bản debug vẫn
  build được, khi đó dùng `versionCode` 1.
- Tăng `version` theo semver thì `versionCode` luôn tăng. Đừng hạ `version` sau khi đã tải lên Play.
- Quy tắc nằm ở hai nơi: `android/app/build.gradle` (dùng khi build) và
  `scripts/android-version.mjs` (in và kiểm tra trước). `scripts/android-release.mjs` truyền số nó
  tính cho Gradle, Gradle dừng nếu hai bên lệch nhau.

## 3. Tạo upload keystore (làm một lần)

Upload key là khoá dùng để ký file AAB trước khi tải lên Play. Tạo và cất **ngoài repo**
(repo công khai), ví dụ `C:/Users/<ten>/keys/`:

```bash
keytool -genkeypair -v \
  -keystore C:/Users/<ten>/keys/namngaymephai-upload.jks \
  -storetype PKCS12 -alias upload \
  -keyalg RSA -keysize 2048 -validity 10000
```

`keytool` nằm trong `<Android Studio>/jbr/bin`. Lệnh sẽ hỏi mật khẩu và thông tin chủ khoá.
Với keystore PKCS12, mật khẩu key trùng mật khẩu keystore.

Sau đó sao chép `android/keystore.properties.example` thành `android/keystore.properties` và điền:

```properties
storeFile=C:/Users/<ten>/keys/namngaymephai-upload.jks
storePassword=...
keyAlias=upload
keyPassword=...
```

- Dùng dấu `/` trong đường dẫn (kể cả trên Windows). Đường dẫn tương đối tính từ thư mục chứa file properties.
- Có thể để file properties ở chỗ khác và trỏ tới bằng biến môi trường
  `NNMP_KEYSTORE_PROPERTIES` hoặc `-PnnmpKeystoreProperties=<đường dẫn>` (tiện cho CI).
- `keystore.properties`, `*.jks`, `*.keystore` đã nằm trong `.gitignore`. Không bao giờ commit chúng.
- Sao lưu keystore và mật khẩu ở nơi an toàn (trình quản lý mật khẩu). Nếu mất upload key, phải
  gửi yêu cầu đặt lại upload key trong Play Console và chờ Google xử lý.

Kiểm tra AAB đã ký đúng khoá:

```bash
keytool -printcert -jarfile android/app/build/outputs/bundle/release/app-release.aab
keytool -list -v -keystore C:/Users/<ten>/keys/namngaymephai-upload.jks -alias upload
```

Hai lệnh phải cho cùng SHA-1 / SHA-256.

## 4. Play App Signing

App mới trên Google Play bắt buộc dùng Play App Signing: Google giữ **app signing key** và ký
lại bản phát cho người dùng; mình chỉ giữ **upload key** ở mục 3.

1. Tạo app trong [Play Console](https://play.google.com/console) với package `com.namngaymephai.app`.
2. Tạo bản phát hành đầu tiên (nên bắt đầu ở kênh Internal testing) và tải file AAB lên.
   Ở bước này Play Console hỏi về Play App Signing: chọn để **Google tạo và quản lý app signing key**
   (mặc định). Khoá dùng ký AAB đầu tiên được ghi nhận là upload key.
3. Mở trang **App signing** của app (thường ở nhóm Setup / "Thiết lập" trong phần Test and release;
   Google hay đổi vị trí menu, tìm chữ "App signing" hoặc "Ký ứng dụng"). Trang này có hai chứng chỉ:
   - **App signing key certificate**: khoá Google dùng ký bản người dùng cài từ Play.
   - **Upload key certificate**: khoá của mình ở mục 3.

   Mỗi chứng chỉ có SHA-1 và SHA-256. Chép cả bốn giá trị cho mục 5.

Lưu ý: tài khoản nhà phát triển cá nhân mới tạo có thể bị yêu cầu chạy closed testing với một số
tester trong một thời gian trước khi được mở production. Xem yêu cầu hiện hành trong Play Console.

## 5. SHA-1 / SHA-256 cần thêm vào Firebase

Đăng nhập Google trong app (`@capacitor-firebase/authentication`) chỉ chạy khi chứng chỉ đã ký
bản đang cài có fingerprint trong Firebase. Vào
[Firebase console → Project settings → General](https://console.firebase.google.com/project/_/settings/general/)
→ thẻ **Your apps** → app Android `com.namngaymephai.app` → **Add fingerprint**:

| Khoá | Dùng cho | Lấy ở đâu | Thêm vào Firebase |
| --- | --- | --- | --- |
| Debug key của từng máy dev | `assembleDebug`, chạy từ Android Studio | `cd android && ./gradlew signingReport` | SHA-1 |
| Upload key | AAB/APK release cài trực tiếp (chưa qua Play) | `keytool -list -v -keystore <file.jks> -alias upload` hoặc trang App signing | SHA-1 và SHA-256 |
| **Play app signing key** | Bản người dùng cài từ Google Play (mọi kênh, kể cả Internal testing) | Play Console → App signing | **SHA-1 và SHA-256** |

- Google Sign-In cần SHA-1. SHA-256 cần cho Play Integrity / App Check và xác thực số điện
  thoại; thêm luôn để sau này khỏi thiếu. App Links thì KHÔNG lấy từ Firebase: nó dùng SHA-256 của
  Play app signing key trong file `/.well-known/assetlinks.json` trên website.
- Thiếu fingerprint của **Play app signing key** là lỗi hay gặp nhất: đăng nhập chạy trên bản build
  ở máy nhưng hỏng trên bản cài từ Play.
- Sau khi thêm fingerprint, **tải lại `google-services.json`** từ Firebase console, chép vào
  `android/app/google-services.json` (đã gitignore, không commit), rồi build lại AAB với
  `--build` tăng thêm 1.
- Kiểm tra trong Firebase console → Authentication → Sign-in method rằng Google đã bật.

## 6. Kiểm tra R8 (minify)

Bản release bật `minifyEnabled`. `android/app/proguard-rules.pro` không cần quy tắc keep riêng vì
Capacitor, plugin Firebase Authentication, Firebase Auth, Play services và androidx.credentials đều
mang sẵn consumer rules. Sau khi nâng cấp Capacitor hoặc plugin, build xong hãy xem
`android/app/build/outputs/mapping/release/`:

```bash
# Lớp plugin phải giữ nguyên tên (bên trái và bên phải mũi tên giống nhau)
grep "FirebaseAuthenticationPlugin ->" android/app/build/outputs/mapping/release/mapping.txt
# Phương thức gọi từ JS phải nằm trong danh sách được giữ
grep "FirebaseAuthenticationPlugin: .*signInWithGoogle" android/app/build/outputs/mapping/release/seeds.txt
```

Nếu một plugin mới bị R8 cắt mất (lỗi kiểu "plugin is not implemented" chỉ ở bản release), thêm
`-keep class <gói của plugin>.** { *; }` vào `proguard-rules.pro`.

`mapping.txt` được đóng sẵn trong AAB nên Play Console tự giải mã stack trace.

## 7. Việc của chủ dự án (tóm tắt)

1. Tạo upload keystore, cất ngoài repo, sao lưu (mục 3).
2. Tạo `android/keystore.properties` trên máy build.
3. Đặt `android/app/google-services.json` từ Firebase console.
4. `npm run android:bundle`, tải AAB lên kênh Internal testing, bật Play App Signing (mục 4).
5. Thêm SHA-1 / SHA-256 của upload key và Play app signing key vào Firebase, tải lại
   `google-services.json`, build lại với `--build 1` (mục 5).
6. Cài bản từ Play (Internal testing) trên máy thật và thử đăng nhập Google trước khi mở rộng kênh.

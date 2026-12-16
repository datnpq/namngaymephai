# Quy tắc R8 riêng của app Nằm Ngay Mé Phải (bản release bật minifyEnabled).
#
# Không cần thêm quy tắc keep cho các thư viện dưới đây vì chúng tự mang theo
# "consumer rules" và R8 gộp vào khi build:
#   - Capacitor (node_modules/@capacitor/android/capacitor/proguard-rules.pro):
#     giữ mọi lớp kế thừa com.getcapacitor.Plugin, các annotation @CapacitorPlugin,
#     @PluginMethod, @PermissionCallback, @ActivityCallback mà bridge đọc bằng reflection.
#   - @capacitor-firebase/authentication (chỉ có -dontwarn cho Facebook / Play Games,
#     là các SDK app này không dùng).
#   - Firebase Auth, Google Play services, androidx.credentials và googleid
#     (quy tắc nằm sẵn trong các file AAR).
# Cách kiểm tra sau khi nâng cấp thư viện: docs/native/android-release.md, mục "Kiểm tra R8".
#
# Nếu sau này thêm plugin hoặc mã native dùng reflection mà không có consumer rules,
# thêm quy tắc keep cho đúng gói đó ở đây, ví dụ:
#-keep class com.vidu.plugin.** { *; }

# Giữ số dòng để stack trace trong Play Console / Crashlytics đọc được
# (giải mã bằng mapping.txt, file này nằm sẵn trong AAB).
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

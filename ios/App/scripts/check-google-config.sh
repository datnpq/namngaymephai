#!/bin/sh
# Chặn bản Release (Archive để nộp App Store / TestFlight) khi cấu hình đăng nhập Google còn dở.
# Được gọi từ build phase "Check Google sign-in config" của target App; Xcode đưa build setting vào biến môi trường.
# Bản Debug (chạy thử, CI Simulator) luôn được bỏ qua.
# Hướng dẫn: docs/native/ios.md, mục "Firebase (đăng nhập Google)".

PLACEHOLDER="com.googleusercontent.apps.chua-cau-hinh"
DOCS="docs/native/ios.md, mục 2 \"Firebase (đăng nhập Google)\""

if [ "${CONFIGURATION:-}" != "Release" ]; then
  echo "check-google-config: bỏ qua (CONFIGURATION=${CONFIGURATION:-chưa đặt}, chỉ kiểm tra bản Release)."
  exit 0
fi

failed=0
plist="${SRCROOT:-.}/App/GoogleService-Info.plist"
scheme="${GOOGLE_REVERSED_CLIENT_ID:-}"

if [ ! -f "$plist" ]; then
  echo "error: Thiếu ${plist}. Tải file từ Firebase console rồi đặt vào ios/App/App/ (đừng commit). Xem ${DOCS}."
  failed=1
fi

if [ -z "$scheme" ]; then
  echo "error: Build setting GOOGLE_REVERSED_CLIENT_ID đang trống, đăng nhập Google sẽ không quay lại được app. Xem ${DOCS}."
  failed=1
elif [ "$scheme" = "$PLACEHOLDER" ]; then
  echo "error: GOOGLE_REVERSED_CLIENT_ID vẫn là giá trị giữ chỗ (${PLACEHOLDER}). Dán REVERSED_CLIENT_ID trong GoogleService-Info.plist vào build setting của target App (cả Debug và Release). Xem ${DOCS}."
  failed=1
fi

if [ "$failed" -ne 0 ]; then
  exit 1
fi

echo "check-google-config: OK (${scheme})."
exit 0

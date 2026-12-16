/// <reference types="@capacitor-firebase/authentication" />
import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.namngaymephai.app',
  appName: 'Nằm Ngay Mé Phải',
  // Bản build riêng cho app (npm run build:native), không đụng tới dist/ của web.
  webDir: 'dist-native',
  backgroundColor: '#f7f4ee',
  plugins: {
    SystemBars: {
      // Tràn viền: WebView nằm dưới thanh trạng thái và thanh điều hướng, CSS tự chừa chỗ
      // bằng env(safe-area-inset-*). WebView cũ (Chromium < 140) được Capacitor đệm lề thay.
      insetsHandling: 'native',
      initialViewportFitValueHint: 'cover',
      // Nền app sáng: chữ và biểu tượng trên thanh hệ thống màu tối.
      style: 'LIGHT'
    },
    FirebaseAuthentication: {
      // Đăng nhập bằng màn hình Google gốc, rồi đưa token cho Firebase JS SDK.
      skipNativeAuth: true,
      providers: ['google.com']
    }
  }
}

export default config

/// <reference types="@capacitor-firebase/authentication" />
import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.namngaymephai.app',
  appName: 'Nằm Ngay Mé Phải',
  // Bản build riêng cho app (npm run build:native), không đụng tới dist/ của web.
  webDir: 'dist-native',
  backgroundColor: '#f7f4ee',
  experimental: {
    ios: {
      spm: {
        // Plugin đăng nhập bản 9 chỉ kéo Google Sign-In SDK khi bật trait 'Google' (cần Swift tools 6.1).
        swiftToolsVersion: '6.1',
        packageTraits: { '@capacitor-firebase/authentication': ['Google'] }
      }
    }
  },
  plugins: {
    FirebaseAuthentication: {
      // Đăng nhập bằng màn hình Google / Apple gốc, rồi đưa token cho Firebase JS SDK.
      // apple.com chỉ được app iOS dùng (App Store yêu cầu khi đã có đăng nhập Google).
      skipNativeAuth: true,
      providers: ['google.com', 'apple.com']
    }
  }
}

export default config

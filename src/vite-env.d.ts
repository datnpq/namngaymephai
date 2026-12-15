/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_VIETMAP_TILES_KEY?: string
  readonly VITE_VIETMAP_SERVICES_KEY?: string
  readonly VITE_GOONG_TILES_KEY?: string
  readonly VITE_GOONG_API_KEY?: string
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
  readonly VITE_FIREBASE_MEASUREMENT_ID?: string
  readonly VITE_ENABLE_LOGIN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_VIETMAP_TILES_KEY?: string
  readonly VITE_VIETMAP_SERVICES_KEY?: string
  readonly VITE_GOONG_TILES_KEY?: string
  readonly VITE_GOONG_API_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

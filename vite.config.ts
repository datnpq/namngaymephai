import { readFileSync } from 'node:fs'
import { integrateTramEV } from './scripts/providers/tramev.mjs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// `vite build --mode native`: bản cho app iOS/Android (Capacitor) ở dist-native/,
// chỉ có bản đồ (không có trang giới thiệu), không có service worker PWA.
export default defineConfig(({ mode }) => {
  const native = mode === 'native'
  return {
  build: {
    outDir: native ? 'dist-native' : 'dist',
    chunkSizeWarningLimit: 1100,
    rollupOptions: {
      input: native ? { app: 'app/index.html' } as Record<string, string> : {
        landing: 'index.html',
        app: 'app/index.html'
      },
      output: {
        manualChunks: {
          maplibre: ['maplibre-gl'],
          react: ['react', 'react-dom']
        }
      }
    }
  },
  plugins: [
    react(),
    // Web: tải data/stations.json song song với JS ngay khi đọc HTML, thay vì đợi app chạy xong
    // mới fetch (khớp với fetch('/data/stations.json') trong fetchStations nên không tải hai lần).
    // App iOS/Android đọc file đóng gói tại chỗ, có khi dùng bản mới đã cất nên không cần.
    !native && {
      name: 'preload-stations',
      transformIndexHtml(html: string, ctx: { path: string }) {
        if (!ctx.path.startsWith('/app/')) return html
        return {
          html,
          tags: [{
            tag: 'link',
            attrs: { rel: 'preload', href: '/data/stations.json', as: 'fetch', crossorigin: 'anonymous' },
            injectTo: 'head' as const
          }]
        }
      }
    },
    {
      name: 'landing-stats',
      transformIndexHtml(html) {
        if (!html.includes('__STATION_COUNT__')) return html
        const data = (name: string) => JSON.parse(readFileSync('public/data/' + name + '.json', 'utf8'))
        const baseline: { brand: string }[] = data('stations').stations
        const release = JSON.parse(readFileSync('scripts/raw/tramev-release.json', 'utf8'))
        const { stations } = integrateTramEV(baseline, release)
        const networks = new Set(stations.map(s => s.brand).filter(b => b && b !== 'Khác'))
        const format = (n: number) => n.toLocaleString('vi-VN')
        return html.replace('__STATION_COUNT__', format(stations.length))
          .replace('__NETWORK_COUNT__', format(networks.size))
          .replace('__CAFE_COUNT__', format(data('cafes').places.length))
          .replace('__FOOD_COUNT__', format(data('food').places.length))
      }
    },
    !native && VitePWA({
      registerType: 'autoUpdate',
      includeManifestIcons: false,
      manifest: {
        id: '/app/',
        name: 'Nằm Ngay Mé Phải — Bản đồ trạm sạc EV',
        short_name: 'Mé Phải EV',
        description: 'Bản đồ 23.000+ trạm sạc xe điện (ô tô & xe máy), quán cà phê & ăn uống toàn quốc',
        lang: 'vi',
        start_url: '/app/',
        scope: '/',
        orientation: 'portrait',
        categories: ['navigation', 'utilities'],
        theme_color: '#0f766e',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [
          { src: '/icons/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ],
        shortcuts: [
          {
            name: 'Tìm trạm gần tôi',
            short_name: 'Gần tôi',
            description: 'Mở bản đồ và tìm trạm sạc gần vị trí hiện tại',
            url: '/app/?nearme=1',
            icons: [{ src: '/icons/pwa-192.png', sizes: '192x192', type: 'image/png' }]
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,svg,png,jpg,ico,json}'],
        globIgnores: ['og-mephai.png', 'data/stations.json', 'data/cafes.json', 'data/food.json', 'data/fuel.json', 'data/swap.json', 'data/camping.json'],
        navigateFallback: null,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/data\/(stations|cafes|food|fuel|swap|camping)\.json$/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'app-data',
              expiration: { maxEntries: 6, maxAgeSeconds: 60 * 60 * 24 * 14 },
              cacheableResponse: { statuses: [200] }
            }
          },
          {
            urlPattern: ({ request }) => {
              if (request.mode !== 'navigate') return false
              const path = request.url.split('?')[0].replace(/^https?:\/\/[^/]+/, '')
              return path === '/' || /^\/app(\/|$)/.test(path)
            },
            handler: 'NetworkFirst',
            options: {
              cacheName: 'html-pages',
              networkTimeoutSeconds: 4,
              matchOptions: { ignoreSearch: true },
              cacheableResponse: { statuses: [200] }
            }
          },
          {
            urlPattern: /^https:\/\/tiles\.openfreemap\.org\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'openfreemap-tiles',
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            urlPattern: /^https:\/\/server\.arcgisonline\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'esri-satellite-tiles',
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ]
  }
})

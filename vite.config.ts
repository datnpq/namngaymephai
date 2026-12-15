import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 1100,
    rollupOptions: {
      input: {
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
    VitePWA({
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
        globIgnores: ['og-mephai.png', 'data/stations.json', 'data/cafes.json', 'data/food.json'],
        navigateFallback: null,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/data\/(stations|cafes|food)\.json$/i,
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
})

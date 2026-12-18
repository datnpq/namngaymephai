import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'maplibre-gl/dist/maplibre-gl.css'
import './styles/app.css'
import './styles/tumlum.css'
import './styles/discover.css'
import './styles/native.css'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { initAnalytics } from './firebase'
import { flushAnalyticsQueue, trackOutboundClicks } from './analytics'
import { isNative } from './platform'

// native.css dùng lớp này cho phần chỉ app mới cần (dải che thanh trạng thái...), bản web không đổi.
if (isNative) document.documentElement.classList.add('native')

window.addEventListener('vite:preloadError', () => {
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
)

trackOutboundClicks()
// Phần dành cho app iOS/Android: chỉ có trong bản build native, bản web không tải plugin nào.
if (import.meta.env.MODE === 'native' && isNative) {
  void import('./native/index.ts').then((native) => native.initNative())
}
void initAnalytics().then((on) => {
  if (on) flushAnalyticsQueue()
})

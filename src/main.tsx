import { language, setLanguage, localizeStatic } from './i18n'
import './styles/language.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'maplibre-gl/dist/maplibre-gl.css'
import './styles/app.css'
import './styles/tumlum.css'
import './styles/discover.css'
import './styles/native.css'
import './styles/energy.css'
import './styles/camping.css'
import './styles/mobile-nav.css'
import './styles/a11y.css'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { startMeasurement } from './analytics'
import { isNative } from './platform'

// native.css dùng lớp này cho phần chỉ app mới cần (dải che thanh trạng thái...), bản web không đổi.
if (isNative) document.documentElement.classList.add('native')

window.addEventListener('vite:preloadError', () => {
  // Bản mới vừa lên thì tải lại một lần là đủ; tệp hỏng hẳn thì không được tải lại mãi.
  try {
    if (Date.now() - Number(sessionStorage.getItem('nnmp.chunkReload')) < 60000) return
    sessionStorage.setItem('nnmp.chunkReload', String(Date.now()))
  } catch {
    return
  }
  window.location.reload()
})

setLanguage(language)
localizeStatic(document.getElementById('root')!)
startMeasurement('app')
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
)

// Phần dành cho app iOS/Android: chỉ có trong bản build native, bản web không tải plugin nào.
if (import.meta.env.MODE === 'native' && isNative) {
  void import('./native/index.ts').then((native) => native.initNative())
}

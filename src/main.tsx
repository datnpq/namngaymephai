import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'maplibre-gl/dist/maplibre-gl.css'
import './styles/app.css'
import './styles/tumlum.css'
import './styles/discover.css'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { initAnalytics } from './firebase'
import { flushAnalyticsQueue, trackOutboundClicks } from './analytics'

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
void initAnalytics().then((on) => {
  if (on) flushAnalyticsQueue()
})

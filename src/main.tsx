import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/playfair-display'
import './index.css'
import App from './App.tsx'
import * as Sentry from '@sentry/react'

// Error monitoring (errors, traces, logs). No replays.
Sentry.init({
  dsn: 'https://cc7affe8b19358deda37ae47652658c5@o4512494125252608.ingest.de.sentry.io/4512528677273680',
  tracesSampleRate: 0.1,
  // Keep personal data out: no user info, cookies, headers, bodies or URL query strings (they carry location).
  dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, stackFrameVariables: false },
  // A tab opened before a deploy asks for a file that no longer exists; that is handled by the reload below.
  ignoreErrors: [/not a valid JavaScript MIME type/i, /dynamically imported module/i, /Importing a module script failed/i],
})

// After a deploy, an open page can request an old hashed file that is gone. Reload once to pick up the new build.
const STALE = /not a valid JavaScript MIME type|dynamically imported module|Importing a module script failed/i
function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem('r4l-reload') || 0)
    if (Date.now() - last < 30000) return
    sessionStorage.setItem('r4l-reload', String(Date.now()))
  } catch { /* storage unavailable: still reload once per page load */ }
  location.reload()
}
if ('serviceWorker' in navigator && import.meta.env.PROD) window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* optional */ }) })
window.addEventListener('vite:preloadError', e => { e.preventDefault(); reloadOnce() })
window.addEventListener('unhandledrejection', e => { if (STALE.test(String((e.reason && e.reason.message) || e.reason))) reloadOnce() })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

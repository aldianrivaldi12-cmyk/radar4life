import { restOutOfSight } from "./still";
import { StrictMode } from 'react'
// After a new release the old page may ask for a file that no longer exists. Reload once to pick up the new version instead of showing a broken screen.
window.addEventListener("vite:preloadError", () => { try { if (sessionStorage.getItem("r4l_reload") !== "1") { sessionStorage.setItem("r4l_reload", "1"); window.location.reload(); } } catch { /* storage blocked */ } });
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/sora'
import '@fontsource-variable/manrope'
import '@fontsource-variable/jetbrains-mono'
import './index.css'
import App from './App.tsx'
// Error monitoring loads after the page is interactive so the first paint is not delayed; errors that happen before that are kept and sent once it is ready.
const early: unknown[] = []
const keep = (e: ErrorEvent | PromiseRejectionEvent) => { if (early.length < 5) early.push('error' in e && e.error ? e.error : (e as PromiseRejectionEvent).reason ?? (e as ErrorEvent).message) }
window.addEventListener('error', keep)
window.addEventListener('unhandledrejection', keep)
const startSentry = () => import('./sentry').then(m => { window.removeEventListener('error', keep); window.removeEventListener('unhandledrejection', keep); early.forEach(m.report) }).catch(() => { /* monitoring is best effort */ })
if (document.readyState === 'complete') setTimeout(startSentry, 0); else window.addEventListener('load', () => setTimeout(startSentry, 0))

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

import { startBuildWatch } from './diag'
startBuildWatch()

restOutOfSight();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

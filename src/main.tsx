import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque'
import './index.css'
import App from './App.tsx'
import * as Sentry from '@sentry/react'

// Error monitoring (errors, traces, logs). No replays.
Sentry.init({
  dsn: 'https://cc7affe8b19358deda37ae47652658c5@o4512494125252608.ingest.de.sentry.io/4512528677273680',
  tracesSampleRate: 0.1,
  // Keep personal data out: no user info, cookies, headers, bodies or URL query strings (they carry location).
  dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, stackFrameVariables: false },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

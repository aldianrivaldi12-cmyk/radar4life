import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/playfair-display'
import { OfficePage } from './Office.tsx'

// The Office is its own page with its own bundle: no public navigation, no service worker, not in the sitemap.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OfficePage />
  </StrictMode>,
)

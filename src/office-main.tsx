import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/playfair-display'
import './index.css'
import { OfficePage } from './Office.tsx'

// The Office is its own page with its own bundle: no public navigation, no service worker, not in the sitemap.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="wrap">
      <div className="brand"><img className="brandLogo" src="/logo-mark.svg" alt="" width="36" height="36" /><h1>Radar4Life Office</h1></div>
      <OfficePage />
      <p className="sub" style={{ marginTop: 20 }}><a href="/">Back to the website</a></p>
    </div>
  </StrictMode>,
)

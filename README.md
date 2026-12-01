# Radar4Life
Free & cheap, near you, right now. UK-first radar for free and cheap offers.

Stack: Vite + React + TypeScript (src/), Cloudflare Worker API (worker/index.ts), Cloudflare D1 database (schema.sql).

## Local
npm install, then npm run build, then npx wrangler dev (needs a .dev.vars file with ADMIN_TOKEN=...).

## Deploy (Cloudflare Workers, connected to this GitHub repo)
- Build command: npm run build
- Deploy command: npx wrangler deploy
- Secret to set in the dashboard: ADMIN_TOKEN (used to log in at /admin)
- D1 binding DB is declared without an id in wrangler.jsonc: Wrangler creates the radar4life database on first deploy, and the Worker creates its tables on first request.

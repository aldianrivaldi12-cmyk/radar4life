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

## Automatic collection

A Cron Trigger runs `scheduled()` every 30 minutes. Each source is an adapter in `worker/collector.ts`
(`name`, `enabled(env)`, `fetch(env)`). The pipeline drops expired and non-UK items, geocodes postcodes,
de-duplicates through `ext_map`, records every run in `source_runs`, and deletes items 7 days after they end.
One failing source never stops the others. Search reads only the rows inside the map box, so it stays fast
with UK-wide data.

Adapters: `ticketmaster` (needs secret `TICKETMASTER_KEY`, free key from developer.ticketmaster.com).
Planned: GOV.UK Fuel Finder (OAuth, needs GOV.UK One Login credentials), Awin offers (needs publisher token).

Admin: `GET /api/admin/sources` (last run per source), `POST /api/admin/collect` (run now).

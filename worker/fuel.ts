import { miles, now, type Env } from "./index";

/*
  UK Fuel Finder (official open data, Open Government Licence v3.0): cheapest petrol and diesel near you.
  Route: the official REST API with OAuth client credentials (docs: developer.fuel-finder.service.gov.uk, checked 5 Dec 2026).
  Off until FUEL_CLIENT_ID and FUEL_CLIENT_SECRET are set as Worker secrets. The CSV download on the portal is not used:
  its link is encrypted for the portal's own button, so we do not work around it.
  Rules from the developer guidelines: reuse tokens, 100 requests/min, 1 request at a time, do not redistribute raw data
  (we only show nearby stations, cheapest first), attribute the source.
  Writes stay low: stations are upserted only when they are new or changed, then updated through the incremental endpoints.
*/
export const FUEL_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS fuel_station (node_id TEXT PRIMARY KEY, name TEXT NOT NULL, brand TEXT NOT NULL DEFAULT '', postcode TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '', lat REAL, lng REAL, motorway INTEGER NOT NULL DEFAULT 0, supermarket INTEGER NOT NULL DEFAULT 0, closed INTEGER NOT NULL DEFAULT 0, phone TEXT, e10 REAL, e10_at INTEGER, b7 REAL, b7_at INTEGER, e5 REAL, b7p REAL, updated INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS idx_fuel_geo ON fuel_station (lat, lng)`,
  `CREATE TABLE IF NOT EXISTS fuel_state (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
];

const DEFAULT_BASE = "https://www.fuel-finder.service.gov.uk";
const FULL_BATCH = 500;        // the service sends 500 per batch: a shorter one is the last, and asking for the next counts as a "failed attempt" that gets us locked out
const MAX_CALLS = 10;          // external requests per cron run; a full load simply continues on the next run
const INFO_EVERY = 6 * 3600;   // station details hardly change. Asked with nothing new they answer 404, and that counts as a "failed attempt": asked every 15 minutes it got half of our runs locked out (24 Dec 2026: 48 of 96)
const FULL_EVERY = 14 * 86400; // full reload every two weeks as a safety net next to the incremental updates

type Bag = Env & { FUEL_CLIENT_ID?: string; FUEL_CLIENT_SECRET?: string; FUEL_API_BASE?: string };
const base = (e: Bag) => (e.FUEL_API_BASE || DEFAULT_BASE).replace(/\/$/, "");
export const fuelEnabled = (e: Bag) => !!(e.FUEL_CLIENT_ID && e.FUEL_CLIENT_SECRET);

async function getState(env: Env, k: string) { return (await env.DB.prepare("SELECT v FROM fuel_state WHERE k=?").bind(k).first<{ v: string }>())?.v ?? null; }
const setState = (env: Env, k: string, v: string) => env.DB.prepare("INSERT INTO fuel_state (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(k, v).run();

async function token(env: Bag): Promise<string> {
  const saved = await getState(env, "token");
  if (saved) { const t = JSON.parse(saved) as { a: string; exp: number }; if (t.exp > now() + 300) return t.a; }
  const r = await fetch(`${base(env)}/api/v1/oauth/generate_access_token`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_id: env.FUEL_CLIENT_ID, client_secret: env.FUEL_CLIENT_SECRET }),
  });
  if (r.status === 429) throw new Slow("fuel token 429: the service asked us to slow down"); // a pause, not a failure
  if (!r.ok) throw new Error(`fuel token ${r.status}`); // never log the body: it may echo credentials
  const j = await r.json() as { data?: { access_token?: string; expires_in?: number } };
  const a = j.data?.access_token; if (!a) throw new Error("fuel token missing");
  await setState(env, "token", JSON.stringify({ a, exp: now() + (j.data?.expires_in ?? 3600) }));
  return a;
}

type Json = Record<string, unknown>;
// One authenticated GET. 404 means "no more batches"; the incremental price endpoint answers 200 with an empty list instead.
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
class Slow extends Error {}
let lastCall = 0;
async function page(env: Bag, tok: string, path: string): Promise<Json[] | null> {
  // The service locks callers out for 5 minutes ("Too many failed attempts") after a burst, and retrying makes it worse.
  // So: one call every 10 seconds, and on the first 429 stop and let the next cron run continue (progress is saved per batch).
  const wait = lastCall + 10000 - Date.now(); if (wait > 0) await sleep(wait);
  const r = await fetch(`${base(env)}${path}`, { headers: { authorization: `Bearer ${tok}`, accept: "application/json" } });
  lastCall = Date.now();
  if (r.status === 404) return null;
  if (r.status === 429) {
    // Keep what the service said (no credentials are ever in a 429) so the cause can be read from source_runs.
    const body = (await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 120);
    throw new Slow(`429 ${path.split("?")[0]} retry-after=${r.headers.get("retry-after") ?? "none"} ${body}`);
  }
  if (!r.ok) throw new Error(`fuel api ${r.status}`);
  const j = await r.json() as unknown;
  const list = Array.isArray(j) ? j : (j as { data?: unknown })?.data;
  return Array.isArray(list) && list.length ? list as Json[] : null;
}

const str = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v: unknown) => { const n = typeof v === "number" ? v : parseFloat(String(v ?? "")); return Number.isFinite(n) ? n : null; };
const flag = (v: unknown) => (v === true || v === "TRUE" || v === "true" ? 1 : 0);
const ts = (v: unknown) => { const t = Date.parse(String(v ?? "")); return Number.isFinite(t) ? Math.floor(t / 1000) : null; };
// Prices are pence per litre. Anything outside a believable range is a typing error at the forecourt (for example pounds), so it is dropped.
const ppl = (v: unknown) => { const n = num(v); return n !== null && n >= 90 && n <= 350 ? Math.round(n * 10) / 10 : null; };

function stationStmt(env: Env, s: Json) {
  const id = str(s.node_id, 80), loc = (s.location ?? {}) as Json;
  const lat = num(loc.latitude), lng = num(loc.longitude);
  if (!id || lat === null || lng === null || lat < 49 || lat > 61 || lng < -9 || lng > 2.5) return null;
  const closed = flag(s.permanent_closure) || flag(s.temporary_closure);
  return env.DB.prepare(
    `INSERT INTO fuel_station (node_id,name,brand,postcode,city,lat,lng,motorway,supermarket,closed,phone,updated) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(node_id) DO UPDATE SET name=excluded.name,brand=excluded.brand,postcode=excluded.postcode,city=excluded.city,lat=excluded.lat,lng=excluded.lng,motorway=excluded.motorway,supermarket=excluded.supermarket,closed=excluded.closed,phone=excluded.phone
     WHERE name<>excluded.name OR brand<>excluded.brand OR lat<>excluded.lat OR lng<>excluded.lng OR closed<>excluded.closed OR motorway<>excluded.motorway OR supermarket<>excluded.supermarket OR postcode<>excluded.postcode OR city<>excluded.city`
  ).bind(id, str(s.trading_name), str(s.brand_name), str(loc.postcode, 12), str(loc.city, 60), lat, lng, flag(s.is_motorway_service_station), flag(s.is_supermarket_service_station), closed, str(s.public_phone_number, 24) || null, now());
}

function priceStmts(env: Env, s: Json) {
  const id = str(s.node_id, 80); if (!id || !Array.isArray(s.fuel_prices)) return [];
  const p: Record<string, { price: number; at: number | null }> = {};
  for (const f of s.fuel_prices as Json[]) {
    const price = ppl(f.price), type = (str(f.fuel_type, 20) ?? "").toUpperCase();
    if (price === null || !type) continue;
    p[type] = { price, at: ts(f.price_last_updated) ?? ts(f.price_change_effective_timestamp) };
  }
  if (!Object.keys(p).length) return [];
  // Only the fuels present in the update are touched, so a partial incremental update never wipes the other prices.
  const sets: string[] = [], args: unknown[] = [];
  if (p.E10) { sets.push("e10=?", "e10_at=?"); args.push(p.E10.price, p.E10.at); }
  const d = p.B7_STANDARD ?? p.B7;
  if (d) { sets.push("b7=?", "b7_at=?"); args.push(d.price, d.at); }
  if (p.E5) { sets.push("e5=?"); args.push(p.E5.price); }
  if (p.B7_PREMIUM) { sets.push("b7p=?"); args.push(p.B7_PREMIUM.price); }
  if (!sets.length) return [];
  sets.push("updated=?"); args.push(now());
  return [env.DB.prepare(`UPDATE fuel_station SET ${sets.join(",")} WHERE node_id=?`).bind(...args, id)];
}

async function chunked(env: Env, stmts: D1PreparedStatement[]) {
  for (let i = 0; i < stmts.length; i += 100) await env.DB.batch(stmts.slice(i, i + 100));
}

type Phase = { phase: "info" | "prices" | "done"; batch: number };
const ymd = (t: number) => new Date(t * 1000).toISOString().replace("T", " ").slice(0, 19);

// The government data has the odd wrong coordinate (a station with an Armagh postcode placed in Sussex). Once a day, a station far from every
// other station in its own postcode area is hidden until the data is fixed. Only gross errors are caught, not small ones.
async function fuelIntegrity(env: Bag) {
  const last = parseInt((await getState(env, "integrity")) ?? "0", 10);
  if (now() - last < 86400) return;
  const area = "CASE WHEN substr(postcode,2,1) BETWEEN '0' AND '9' THEN substr(postcode,1,1) ELSE substr(postcode,1,2) END";
  const base = `SELECT node_id,lat,lng,${area} area FROM fuel_station WHERE closed=0 AND lat IS NOT NULL AND postcode<>''`;
  await env.DB.prepare(`UPDATE fuel_station SET closed=1 WHERE node_id IN (SELECT a.node_id FROM (${base}) a JOIN (SELECT area, AVG(lat) la, AVG(lng) ln FROM (${base}) GROUP BY area HAVING COUNT(*)>=5) m ON a.area=m.area WHERE ABS(a.lat-m.la)>2.5 OR ABS(a.lng-m.ln)>4)`).run();
  // Daily head count, so the Office page never has to scan the whole fuel table.
  const c = await env.DB.prepare("SELECT SUM(e10 IS NOT NULL) e10, SUM(b7 IS NOT NULL) b7 FROM fuel_station WHERE closed=0").first<{ e10: number | null; b7: number | null }>();
  await setState(env, "counts", JSON.stringify({ e10: c?.e10 ?? 0, b7: c?.b7 ?? 0 }));
  await setState(env, "integrity", String(now()));
}
export async function syncFuel(env: Bag) {
  if (!fuelEnabled(env)) return null;
  try { const r = await syncFuelInner(env); await fuelIntegrity(env).catch(() => {}); return r; } catch (e) {
    // Being told to slow down is not a failure: progress is saved batch by batch and the next run carries on.
    if (e instanceof Slow) { await env.DB.prepare("INSERT INTO source_runs (source,ran_at,fetched,saved,skipped,error) VALUES ('fuel',?,0,0,1,?)").bind(now(), e.message.slice(0, 250)).run(); return null; }
    throw e;
  }
}
async function syncFuelInner(env: Bag): Promise<{ calls: number; stations: number; mode: string }> {
  const t0 = now();
  const last = parseInt(await getState(env, "last_full") ?? "0", 10);
  let calls = 0, written = 0, mode = "incremental";
  const tok = await token(env);
  const fresh = last === 0 || t0 - last > FULL_EVERY;
  if (fresh || (await getState(env, "phase"))) {
    // Full load, resumable: stations first, then prices, a few batches per run.
    mode = "full";
    let st: Phase = JSON.parse((await getState(env, "phase")) ?? '{"phase":"info","batch":1}');
    if (fresh && !(await getState(env, "phase"))) st = { phase: "info", batch: 1 };
    while (calls < MAX_CALLS && st.phase !== "done") {
      const rows = await page(env, tok, st.phase === "info" ? `/api/v1/pfs?batch-number=${st.batch}` : `/api/v1/pfs/fuel-prices?batch-number=${st.batch}`);
      calls++;
      if (!rows) { st = st.phase === "info" ? { phase: "prices", batch: 1 } : { phase: "done", batch: 0 }; continue; }
      const stmts = st.phase === "info" ? rows.map(r => stationStmt(env, r)).filter((x): x is D1PreparedStatement => !!x) : rows.flatMap(r => priceStmts(env, r));
      await chunked(env, stmts); written += stmts.length;
      st = { ...st, batch: st.batch + 1 };
      await setState(env, "phase", JSON.stringify(st));
    }
    if (st.phase === "done") {
      await env.DB.prepare("DELETE FROM fuel_state WHERE k='phase'").run();
      await setState(env, "last_full", String(t0)); await setState(env, "last_inc", String(t0));
    }
  } else {
    // Incremental: changes since the last run (small overlap so nothing is missed between runs).
    const lastInc = parseInt(await getState(env, "last_inc") ?? String(t0 - 3600), 10), lastInfo = parseInt(await getState(env, "last_info") ?? String(lastInc), 10), askInfo = t0 - lastInfo >= INFO_EVERY;
    if (!(await getState(env, "last_info"))) await setState(env, "last_info", String(lastInc));
    // Prices first: they are what people come for.
    for (const kind of (askInfo ? ["prices", "info"] : ["prices"]) as ("info" | "prices")[]) {
      const since = ymd((kind === "info" ? lastInfo : lastInc) - 600);
      for (let b = 1; calls < MAX_CALLS; b++) {
        const q = kind === "info" ? `/api/v1/pfs?batch-number=${b}` : `/api/v1/pfs/fuel-prices?batch-number=${b}`;
        const rows = await page(env, tok, `${q}&effective-start-timestamp=${encodeURIComponent(since)}`);
        calls++;
        if (!rows) break;
        const stmts = kind === "info" ? rows.map(r => stationStmt(env, r)).filter((x): x is D1PreparedStatement => !!x) : rows.flatMap(r => priceStmts(env, r));
        await chunked(env, stmts); written += stmts.length;
        if (rows.length < FULL_BATCH) break;
      }
      await setState(env, kind === "info" ? "last_info" : "last_inc", String(t0));
    }
  }
  const total = 0; // a COUNT(*) over every station each run would read thousands of rows for nothing
  await env.DB.prepare("INSERT INTO source_runs (source,ran_at,fetched,saved,skipped,error) VALUES ('fuel',?,?,?,0,NULL)").bind(t0, calls, written).run();
  return { calls, stations: total, mode };
}

const FUELS = { e10: "Unleaded E10", b7: "Diesel B7" } as const;

// GET /api/fuel?lat&lng&fuel=e10|b7&radius=miles (default 8, max 25). Nearest stations with a recent price, cheapest first.
export async function fuelApi(env: Bag, url: URL): Promise<Response> {
  const headers = { "content-type": "application/json", "cache-control": "public, max-age=300" };
  const lat = parseFloat(url.searchParams.get("lat") ?? ""), lng = parseFloat(url.searchParams.get("lng") ?? "");
  const fuel = url.searchParams.get("fuel") === "b7" ? "b7" : "e10";
  const radius = Math.min(25, Math.max(1, parseFloat(url.searchParams.get("radius") ?? "8") || 8));
  if (!fuelEnabled(env)) return new Response(JSON.stringify({ enabled: false, fuel, stations: [] }), { headers });
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return new Response(JSON.stringify({ error: "lat and lng needed" }), { status: 400, headers: { "content-type": "application/json" } });
  const dLat = radius / 69, dLng = radius / (69 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const t = now();
  const rows = (await env.DB.prepare(
    `SELECT node_id,name,brand,postcode,city,lat,lng,motorway,supermarket,${fuel} AS price,${fuel}_at AS at FROM fuel_station WHERE closed=0 AND ${fuel} IS NOT NULL AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ? LIMIT 400`
  ).bind(lat - dLat, lat + dLat, lng - dLng, lng + dLng).all<{ node_id: string; name: string; brand: string; postcode: string; city: string; lat: number; lng: number; motorway: number; supermarket: number; price: number; at: number | null }>()).results;
  const near = rows.map(r => ({ ...r, miles: miles(lat, lng, r.lat, r.lng) })).filter(r => r.miles <= radius && (r.at === null || t - r.at < 14 * 86400));
  near.sort((a, b) => a.price - b.price || a.miles - b.miles);
  const asOf = (await getState(env, "last_inc")) ?? null;
  const stations = near.slice(0, 40).map(r => ({
    id: r.node_id, name: r.name, brand: r.brand, postcode: r.postcode, city: r.city, lat: r.lat, lng: r.lng,
    pence: r.price, updatedAt: r.at, miles: Math.round(r.miles * 10) / 10, motorway: !!r.motorway, supermarket: !!r.supermarket,
  }));
  const avg = near.length ? Math.round((near.reduce((a, r) => a + r.price, 0) / near.length) * 10) / 10 : null;
  const hasData = !!(await env.DB.prepare("SELECT 1 FROM fuel_station LIMIT 1").first());
  return new Response(JSON.stringify({ enabled: true, loading: !hasData, fuel, label: FUELS[fuel], radius, count: near.length, average: avg, syncedAt: asOf ? parseInt(asOf, 10) : null, stations }), { headers });
}

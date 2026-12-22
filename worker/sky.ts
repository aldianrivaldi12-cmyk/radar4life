// The next days' weather per hour, so the radar can put indoor places first when it rains.
// MET Norway Locationforecast 2.0, CC BY 4.0 (credited in the footer and on About). Their rules, read 22 Dec 2026: name ourselves, never ask again
// before Expires (3 hours at least outside the Nordic countries), use If-Modified-Since, at most 4 decimals, go through our own server.
import { now, type Env } from "./index";

export const SKY_SCHEMA = [`CREATE TABLE IF NOT EXISTS sky_cells (k TEXT PRIMARY KEY, data TEXT NOT NULL, exp INTEGER NOT NULL, modified TEXT, seen INTEGER NOT NULL DEFAULT 0)`];
export type SkyHour = { t: number; c: number; mm: number; /** snow or sleet, as the forecast itself calls it */ s?: 1 };
const UA = "radar4life.com/1.0 hello@radar4life.com", LEAST = 3 * 3600;

export function toHours(j: any, from: number): SkyHour[] {
  const out: SkyHour[] = [];
  for (const x of j?.properties?.timeseries ?? []) {
    const t = Date.parse(x?.time) / 1000, c = Number(x?.data?.instant?.details?.air_temperature), one = x?.data?.next_1_hours, six = x?.data?.next_6_hours;
    const snow = /snow|sleet/.test(String((one ?? six)?.summary?.symbol_code ?? "")) ? { s: 1 as const } : {};
    if (!Number.isFinite(t) || !Number.isFinite(c) || t < from - 3600 || t > from + 4 * 86400 + 3600) continue;
    if (one) { const mm = Number(one.details?.precipitation_amount ?? 0); out.push({ t, c: Math.round(c), mm: Math.round(mm * 10) / 10, ...snow }); }
    else if (six) { const mm = Number(six.details?.precipitation_amount ?? 0) / 6; for (let h = 0; h < 6; h++) out.push({ t: t + h * 3600, c: Math.round(c), mm: Math.round(mm * 10) / 10, ...snow }); } // later days come per six hours
  }
  return out;
}

/** One forecast per square of about 10 km, shared by everybody in it, so no exact position leaves our server. */
export async function skyFor(env: Env, url: URL): Promise<Response> {
  const lat = Number(url.searchParams.get("lat")), lng = Number(url.searchParams.get("lng"));
  const reply = (hours: SkyHour[], cache: string) => new Response(JSON.stringify({ hours }), { headers: { "content-type": "application/json", "cache-control": cache } });
  if (!(lat > 49.8 && lat < 60.95 && lng > -8.7 && lng < 1.85)) return reply([], "no-store");
  const la = lat.toFixed(1), ln = lng.toFixed(1), k = `${la},${ln}`, t = now();
  const held = await env.DB.prepare("SELECT data, exp, modified FROM sky_cells WHERE k=?").bind(k).first<{ data: string; exp: number; modified: string | null }>();
  const old = () => (held ? (JSON.parse(held.data) as SkyHour[]).filter(h => h.t > t - 3600) : []);
  if (held && held.exp > t) return reply(old(), "public, max-age=1800");
  try {
    const r = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${la}&lon=${ln}`, { headers: { "user-agent": UA, accept: "application/json", ...(held?.modified ? { "if-modified-since": held.modified } : {}) }, signal: AbortSignal.timeout(6000) });
    const exp = Math.max(t + LEAST, Math.floor(Date.parse(r.headers.get("expires") ?? "") / 1000) || 0) + Math.floor(Math.random() * 300);
    if (r.status === 304 && held) { await env.DB.prepare("UPDATE sky_cells SET exp=? WHERE k=?").bind(exp, k).run(); return reply(old(), "public, max-age=1800"); }
    if (!r.ok) throw new Error(`sky ${r.status}`);
    const hours = toHours(await r.json(), t);
    if (!hours.length) throw new Error("sky empty");
    await env.DB.prepare("INSERT OR REPLACE INTO sky_cells (k,data,exp,modified,seen) VALUES (?,?,?,?,?)").bind(k, JSON.stringify(hours), exp, r.headers.get("last-modified"), t).run();
    return reply(hours, "public, max-age=1800");
  } catch {
    // Asked to slow down or no answer: leave them alone for half an hour. Without weather the radar simply does not mention it.
    await env.DB.prepare("INSERT INTO sky_cells (k,data,exp,modified,seen) VALUES (?,'[]',?,NULL,?) ON CONFLICT(k) DO UPDATE SET exp=excluded.exp").bind(k, t + 1800, t).run();
    return reply(old(), "public, max-age=300");
  }
}

// The map's Sport layer: one pin per venue, from the OpenActive sessions the collector already works out (CC BY 4.0).
// Saved as half-degree tiles so a map request reads one small row instead of tens of thousands of sessions.
import type { Env } from "./index";
import type { Candidate } from "./collector";

export const SPORT_SCHEMA = [`CREATE TABLE IF NOT EXISTS sport_tiles (k TEXT PRIMARY KEY, data TEXT NOT NULL, at INTEGER NOT NULL)`];
const TILE = 0.5; // degrees; must match src/mapLayers.ts
const EVERY = 6 * 3600; // rebuilt four times a day: a few hundred row writes, well inside D1's free limit
export type Venue = [lat: number, lng: number, name: string, postcode: string, url: string, sessions: [title: string, start: number, price: number][]];

const clean = (t: string) => t.replace(/\s+(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+\d{1,2}[:.]\d{2}$/i, "").trim().slice(0, 60);

export function venueTiles(list: Candidate[]): Map<string, Venue[]> {
  const venues = new Map<string, { v: Venue; all: Map<string, [string, number, number]> }>();
  for (const c of list) {
    // GoodGym is volunteering, not a sport venue. A bare "London, UK" is a city centre point, not a place.
    if (c.extId.startsWith("gg-") || c.lat == null || c.lng == null || !c.placeName || /^[A-Za-z .'-]+, UK$/.test(c.placeName)) continue;
    const k = `${c.lat.toFixed(4)},${c.lng.toFixed(4)}`;
    let x = venues.get(k);
    if (!x) venues.set(k, (x = { v: [+c.lat.toFixed(5), +c.lng.toFixed(5), c.placeName.slice(0, 90), c.postcode ?? "", c.sourceUrl ?? "", []], all: new Map() }));
    const title = clean(c.title);
    x.all.set(`${title}|${c.startAt}`, [title, c.startAt, c.valueLabel === "Free" ? 0 : Number(c.valueLabel.replace("£", "")) || 0]);
  }
  const tiles = new Map<string, Venue[]>();
  for (const { v, all } of venues.values()) {
    const perDay = new Map<number, number>();
    v[5] = [...all.values()].sort((a, b) => a[1] - b[1]).filter(s => {
      const d = Math.floor(s[1] / 86400), n = perDay.get(d) ?? 0;
      perDay.set(d, n + 1);
      return n < 6;
    }).slice(0, 24);
    const k = `${Math.floor(v[0] / TILE)}_${Math.floor(v[1] / TILE)}`;
    const t = tiles.get(k); if (t) t.push(v); else tiles.set(k, [v]);
  }
  return tiles;
}

export async function saveSport(env: Env, list: Candidate[], nowSec: number) {
  const last = await env.DB.prepare("SELECT MAX(at) AS at FROM sport_tiles").first<{ at: number | null }>();
  if (last?.at && nowSec - last.at < EVERY) return;
  const rows = [...venueTiles(list)].map(([k, v]) => env.DB.prepare("INSERT OR REPLACE INTO sport_tiles (k,data,at) VALUES (?,?,?)").bind(k, JSON.stringify(v), nowSec));
  if (!rows.length) return; // feeds down: keep what we have
  await env.DB.batch([...rows, env.DB.prepare("DELETE FROM sport_tiles WHERE at<?").bind(nowSec)]);
}

export async function sportTile(env: Env, url: URL): Promise<Response> {
  const k = url.searchParams.get("k") ?? "";
  const row = /^-?\d{1,3}_-?\d{1,3}$/.test(k) ? await env.DB.prepare("SELECT data FROM sport_tiles WHERE k=?").bind(k).first<{ data: string }>() : null;
  return new Response(row?.data ?? "[]", { headers: { "content-type": "application/json", "cache-control": "public, max-age=900" } });
}

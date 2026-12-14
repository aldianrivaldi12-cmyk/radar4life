// Free places for children around one spot: playgrounds and city farms from OpenStreetMap (ODbL, credited on the page).
// Asked for one small area at a time and kept in D1, so the public Overpass servers are called rarely.
import { now, type Env } from "./index";
import { limited, ipKey } from "./auth";

export const KIDS_SCHEMA = [`CREATE TABLE IF NOT EXISTS kid_cells (k TEXT PRIMARY KEY, data TEXT NOT NULL, at INTEGER NOT NULL)`];
export type KidPlace = { kind: "playground" | "farm"; name: string; lat: number; lng: number };

const UA = "Radar4Life/1.0 (hello@radar4life.com)";
const ENDPOINTS = [
  "https://overpass.atownsend.org.uk/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const FRESH = 14 * 86400;

export const kidsQuery = (lat: number, lng: number) =>
  `[out:json][timeout:20];(nwr["leisure"="playground"]["access"!~"private|customers|no|permit"](around:4000,${lat},${lng});nwr["name"~"(City|Community) Farm$"](around:12000,${lat},${lng}););out center tags 500;`;

export function toPlaces(elements: any[]): KidPlace[] {
  const out: KidPlace[] = [];
  for (const el of elements ?? []) {
    const tags = el?.tags ?? {};
    const lat = Number(el.lat ?? el.center?.lat), lng = Number(el.lon ?? el.center?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || tags.fee === "yes") continue;
    const name = typeof tags.name === "string" ? tags.name.replace(/\s+/g, " ").trim().slice(0, 80) : "";
    const farm = /(city|community) farm$/i.test(name) && tags.leisure !== "playground";
    if (!farm && tags.leisure !== "playground") continue;
    out.push({ kind: farm ? "farm" : "playground", name: name || "Playground", lat: +lat.toFixed(5), lng: +lng.toFixed(5) });
  }
  return out;
}

async function ask(env: Env, lat: number, lng: number): Promise<KidPlace[] | null> {
  for (const url of env.OVERPASS_URL ? [env.OVERPASS_URL] : ENDPOINTS) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": UA }, body: "data=" + encodeURIComponent(kidsQuery(lat, lng)), signal: AbortSignal.timeout(9000) });
      if (!r.ok) continue;
      const d = (await r.json()) as { elements?: any[]; remark?: string };
      if (d.remark && !d.elements?.length) continue; // the server gave up half way
      return toPlaces(d.elements ?? []);
    } catch { /* next server */ }
  }
  return null;
}

// Spots are rounded to about 3 km squares, so neighbours share one saved answer and no exact position is stored.
export async function kidPlaces(req: Request, env: Env, ctx: ExecutionContext, url: URL): Promise<Response> {
  const lat = Number(url.searchParams.get("lat")), lng = Number(url.searchParams.get("lng"));
  const reply = (places: KidPlace[], ok: boolean, cache: string) => new Response(JSON.stringify({ places, ok }), { headers: { "content-type": "application/json", "cache-control": cache } });
  if (!(lat > 49.8 && lat < 60.9 && lng > -8.7 && lng < 1.8)) return reply([], true, "no-store");
  const la = +(Math.round(lat / 0.03) * 0.03).toFixed(2), ln = +(Math.round(lng / 0.05) * 0.05).toFixed(2), k = `${la},${ln}`;
  const hit = await env.DB.prepare("SELECT data,at FROM kid_cells WHERE k=?").bind(k).first<{ data: string; at: number }>();
  const save = async () => {
    const places = await ask(env, la, ln);
    if (places) await env.DB.prepare("INSERT OR REPLACE INTO kid_cells (k,data,at) VALUES (?,?,?)").bind(k, JSON.stringify(places), now()).run();
    return places;
  };
  if (hit) {
    if (now() - hit.at > FRESH) ctx.waitUntil(save());
    return reply(JSON.parse(hit.data) as KidPlace[], true, "public, max-age=3600");
  }
  // A new square costs a call to a public server, so one address may only open a few per hour.
  if (await limited(env, `kid:${await ipKey(req)}`, 12, 3600)) return reply([], false, "no-store");
  const places = await save();
  return places ? reply(places, true, "public, max-age=3600") : reply([], false, "no-store");
}

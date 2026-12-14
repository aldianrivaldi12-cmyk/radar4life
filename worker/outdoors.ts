// Walks and dog-friendly places around one spot, from OpenStreetMap (ODbL, credited on the page).
// Same approach as playgrounds: ask for one small square at a time and keep the answer in D1.
import { now, type Env } from "./index";
import { limited, ipKey } from "./auth";

export const OUTDOOR_SCHEMA = [`CREATE TABLE IF NOT EXISTS outdoor_cells (k TEXT PRIMARY KEY, data TEXT NOT NULL, at INTEGER NOT NULL)`];
export type OutKind = "walks" | "dogs";
export type OutPlace = { name: string; lat: number; lng: number; what: string; note: string };

const UA = "Radar4Life/1.0 (hello@radar4life.com)";
const ENDPOINTS = ["https://overpass.atownsend.org.uk/api/interpreter", "https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
const FRESH = 14 * 86400;
const OPEN = `["access"!~"private|customers|no|permit"]`;

export function outdoorQuery(kind: OutKind, lat: number, lng: number) {
  const a = (m: number) => `(around:${m},${lat},${lng})`;
  const parts = kind === "walks"
    ? [`nwr["leisure"="nature_reserve"]["name"]${OPEN}${a(6000)}`, `way["leisure"="park"]["name"]${OPEN}${a(2500)}`, `node["tourism"="viewpoint"]["name"]${OPEN}${a(6000)}`, `nwr["operator"="National Trust"]["name"]${OPEN}${a(10000)}`, `relation["route"="hiking"]["name"]${a(2500)}`]
    : [`nwr["leisure"="dog_park"]${OPEN}${a(10000)}`, `nwr["amenity"~"^(pub|cafe|restaurant)$"]["dog"~"^(yes|leashed|unleashed|outside)$"]["name"]${a(5000)}`, `nwr["leisure"~"^(park|nature_reserve)$"]["dog"~"^(yes|leashed|unleashed|designated)$"]["name"]${a(8000)}`];
  return `[out:json][timeout:25];(${parts.join(";")};);out center tags 400;`;
}

const LEAD: Record<string, string> = { leashed: "Dogs on a lead", unleashed: "Dogs can go off the lead", outside: "Dogs welcome outside", yes: "Dogs welcome", designated: "Dogs welcome" };

export function toOutPlaces(kind: OutKind, elements: any[]): OutPlace[] {
  const out: OutPlace[] = [], seen = new Set<string>();
  for (const el of elements ?? []) {
    const t = el?.tags ?? {};
    const lat = Number(el.lat ?? el.center?.lat), lng = Number(el.lon ?? el.center?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    let name = typeof t.name === "string" ? t.name.replace(/\s+/g, " ").trim().slice(0, 80) : "";
    let what = "", note = "";
    if (kind === "walks") {
      const trust = /National Trust/i.test(t.operator ?? "");
      what = t.route === "hiking" ? "Walking route" : t.tourism === "viewpoint" ? "Viewpoint" : trust ? "National Trust" : t.leisure === "nature_reserve" ? "Nature reserve" : t.leisure === "park" ? "Park" : "";
      // Never call a paid place free: National Trust houses, gardens and car parks often charge.
      note = t.fee === "yes" ? "There is an entry fee" : trust ? "Members free. Others may pay for entry or parking" : what === "Walking route" ? "The pin marks the middle of the route" : "";
    } else {
      const eat = /^(pub|cafe|restaurant)$/.test(t.amenity ?? "");
      what = t.leisure === "dog_park" ? "Dog park" : eat ? `Dog friendly ${t.amenity === "cafe" ? "cafe" : t.amenity}` : "Dog friendly outdoors";
      name ||= what === "Dog park" ? "Dog park" : "";
      note = [LEAD[t.dog] ?? "", t.fee === "yes" ? "There is a fee" : ""].filter(Boolean).join(". ");
    }
    if (!what || !name) continue;
    const key = `${name}|${lat.toFixed(3)},${lng.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name, what, note, lat: +lat.toFixed(5), lng: +lng.toFixed(5) });
  }
  return out;
}

async function ask(env: Env, kind: OutKind, lat: number, lng: number): Promise<OutPlace[] | null> {
  for (const url of env.OVERPASS_URL ? [env.OVERPASS_URL] : ENDPOINTS) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": UA }, body: "data=" + encodeURIComponent(outdoorQuery(kind, lat, lng)), signal: AbortSignal.timeout(kind === "walks" ? 20000 : 12000) });
      if (!r.ok) continue;
      const d = (await r.json()) as { elements?: any[]; remark?: string };
      if (d.remark && !d.elements?.length) continue;
      return toOutPlaces(kind, d.elements ?? []);
    } catch { /* next server */ }
  }
  return null;
}

export async function outdoorPlaces(req: Request, env: Env, ctx: ExecutionContext, url: URL): Promise<Response> {
  const lat = Number(url.searchParams.get("lat")), lng = Number(url.searchParams.get("lng"));
  const kind: OutKind = url.searchParams.get("kind") === "dogs" ? "dogs" : "walks";
  const reply = (places: OutPlace[], ok: boolean, cache: string) => new Response(JSON.stringify({ places: places.filter(p => p.name !== "Viewpoint").map(p => (p.what === "Viewpoint" && !p.note ? { ...p, note: "Some viewpoints charge. Check before you go" } : p)), ok }), { headers: { "content-type": "application/json", "cache-control": cache } });
  if (!(lat > 49.8 && lat < 60.9 && lng > -8.7 && lng < 1.8)) return reply([], true, "no-store");
  const la = +(Math.round(lat / 0.05) * 0.05).toFixed(2), ln = +(Math.round(lng / 0.08) * 0.08).toFixed(2), k = `${kind}:${la},${ln}`;
  const hit = await env.DB.prepare("SELECT data,at FROM outdoor_cells WHERE k=?").bind(k).first<{ data: string; at: number }>();
  const save = async () => {
    const places = await ask(env, kind, la, ln);
    if (places) await env.DB.prepare("INSERT OR REPLACE INTO outdoor_cells (k,data,at) VALUES (?,?,?)").bind(k, JSON.stringify(places), now()).run();
    return places;
  };
  if (hit) {
    if (now() - hit.at > FRESH) ctx.waitUntil(save());
    return reply(JSON.parse(hit.data) as OutPlace[], true, "public, max-age=3600");
  }
  // A new square costs a call to a public server, so one address may only open a few per hour.
  if (await limited(env, `out:${await ipKey(req)}`, 20, 3600)) return reply([], false, "no-store");
  const places = await save();
  return places ? reply(places, true, "public, max-age=3600") : reply([], false, "no-store");
}

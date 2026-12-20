// Geograph photos (CC BY-SA 2.0, photographer credited on the card) for places that have no photo of their own.
// Runs a few places per cron tick, slowly (Geograph asks for on-demand use, well under 1 request a second, never bulk).
// A photo is used only when its title contains the place's distinctive name words; otherwise the place keeps its illustration.
import { now, type Env } from "./index";

const UA = "Radar4Life/1.0 (+https://radar4life.com; radar4life.team@gmail.com)";
const API = "https://api.geograph.org.uk/syndicator.php";
const RADIUS_KM = 0.4;

// Words that say what kind of place it is, not which one. They never count as the name.
const GENERIC = new Set(["the", "and", "of", "at", "in", "on", "for", "a", "an", "st", "saint", "free", "public", "community", "centre", "center", "hub", "hall",
  "library", "libraries", "museum", "gallery", "park", "gardens", "garden", "church", "cafe", "cafes", "shop", "store", "market", "pub", "school", "club", "pool",
  "leisure", "sports", "sport", "fridge", "swap", "box", "book", "books", "toilets", "toilet", "memorial", "green", "road", "street", "lane", "north", "south", "east", "west", "new", "old"]);

// What kind of building the place is. When the place name says it, the photo title must say it too:
// "Whitehawk Library" must not get a photo called "Whitehawk Primary school", nor "Shoreham Library" one of a church.
export const KIND = new Set(["museum", "library", "gallery", "church", "chapel", "cathedral", "abbey", "priory", "castle", "pier", "theatre", "cinema", "hall", "pub", "cafe", "school", "pool", "market", "station", "mill", "farm", "garden", "gardens", "park"]);
/** The kind word of a place name ("library", "museum", ...), or undefined when the name does not say one. */
export function kindWord(placeName: string): string | undefined { return words(placeName).find(w => KIND.has(w)); }

export function words(s: string): string[] {
  return s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").split(/[^a-z0-9]+/).filter(Boolean);
}
/** The words of a place name that identify it. Empty = too generic to match safely. */
export function nameWords(placeName: string): string[] {
  return [...new Set(words(placeName).filter(w => w.length >= 3 && !GENERIC.has(w)))];
}

export type GeoPhoto = { title: string; link: string; author: string; thumb: string; licence?: string };
export type GeoPick = { img: string; page: string; credit: string };

/** The best photo whose title holds every distinctive word of the place name (at most 3 words are required). */
export function pickPhoto(placeName: string, photos: GeoPhoto[]): GeoPick | null {
  const need = nameWords(placeName).slice(0, 3);
  if (!need.length) return null;
  const kind = kindWord(placeName);
  for (const p of photos) {
    if (!p || typeof p.title !== "string" || typeof p.link !== "string" || typeof p.thumb !== "string" || typeof p.author !== "string") continue;
    if (!/^https:\/\/www\.geograph\.org\.uk\/photo\/\d+$/.test(p.link)) continue;
    if (!/^https:\/\/s\d\.geograph\.org\.uk\/[\w/.-]+_120x120\.jpg$/.test(p.thumb)) continue;
    if (p.licence && !/creativecommons\.org\/licenses\/by-sa\//.test(p.licence)) continue;
    const title = new Set(words(p.title.replace(/^[A-Z]{1,2}\d{4,10}\s*:\s*/, "")));
    if (!need.every(w => title.has(w))) continue;
    if (kind && !title.has(kind)) continue;
    const author = p.author.replace(/[<>]/g, "").trim().slice(0, 80);
    if (!author) continue;
    return { img: p.thumb.replace("_120x120.jpg", ".jpg"), page: p.link, credit: author };
  }
  return null;
}

type Row = { id: number; place_name: string; lat: number; lng: number };

/** Looks up at most `limit` places that have no photo. A place is looked up once (found or not). */
export async function geographPhotos(env: Env, limit = 10): Promise<number> {
  const key = env.GEOGRAPH_KEY;
  if (!key) return 0;
  const t = now();
  const rows = (await env.DB.prepare(
    `SELECT id, place_name, lat, lng FROM items
     WHERE hidden=0 AND online=0 AND end_at>? AND geo_checked_at IS NULL AND source IN ('osm','curated')
       AND COALESCE(NULLIF(image_url,''),NULLIF(og_image_url,'')) IS NULL
       AND place_name<>'See map' AND lat<>0
     ORDER BY ((lat-50.83)*(lat-50.83) + ((lng+0.14)*0.63)*((lng+0.14)*0.63)) LIMIT ?`
  ).bind(t, limit * 4).all<Row>()).results ?? [];
  let found = 0, looked = 0;
  for (const r of rows) {
    if (looked >= limit) break;
    if (!nameWords(r.place_name).length) { await env.DB.prepare("UPDATE items SET geo_checked_at=? WHERE id=?").bind(t, r.id).run(); continue; } // too generic: never retried
    if (looked > 0) await new Promise(res => setTimeout(res, 1200));
    looked++;
    try {
      const url = `${API}?format=JSON&key=${encodeURIComponent(key)}&location=${r.lat},${r.lng}&distance=${RADIUS_KM}&perpage=30&text=${encodeURIComponent(nameWords(r.place_name).join(" "))}`;
      const res = await fetch(url, { headers: { "user-agent": UA } });
      if (!res.ok) { if (res.status === 429 || res.status >= 500) break; continue; } // busy: try again on a later run
      const d = (await res.json()) as { items?: GeoPhoto[] };
      const pick = pickPhoto(r.place_name, Array.isArray(d.items) ? d.items : []);
      if (pick) {
        await env.DB.prepare("UPDATE items SET geo_img=?, geo_page=?, geo_credit=?, geo_checked_at=? WHERE id=?").bind(pick.img, pick.page, pick.credit, t, r.id).run();
        found++;
      } else await env.DB.prepare("UPDATE items SET geo_checked_at=? WHERE id=?").bind(t, r.id).run();
    } catch { /* network error: try again on a later run */ }
  }
  return found;
}

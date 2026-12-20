// Wikimedia Commons photos for places that have no photo of their own (and no Geograph photo either).
// Runs a few places per cron tick. A photo is used only when its file title holds every distinctive word of the place name,
// it is a landscape JPEG with a free licence, and it was taken within a few hundred metres. Otherwise the place keeps its illustration.
import { now, type Env } from "./index";
import { kindWord, nameWords, words } from "./geograph";

const UA = "Radar4Life/1.0 (+https://radar4life.com; radar4life.team@gmail.com)";
const RADIUS_M = 400;

export type CommonsPage = {
  title?: string;
  imageinfo?: { descriptionurl?: string; width: number; height: number; mime: string; extmetadata?: Record<string, { value?: string }> }[];
};
export type CommonsPick = { img: string; page: string; credit: string; licence: string };

// Titles that say the picture is of something else than the place itself.
const BAD_TITLE = /\b(car|cars|motor|motortreff|aerial|luftaufnahme|map|logo|plan|diagram|poster|flyer|signature|portrait|crest|coat of arms)\b/;

/** 0 = public domain / CC0, 1 = CC BY or CC BY-SA 2.0 to 4.0, 9 = not usable. */
export function licenceRank(lic: string): number {
  if (/^(CC0|Public domain|PD)/i.test(lic)) return 0;
  if (/^CC BY(-SA)? [234]\.0$/i.test(lic)) return 1;
  return 9;
}

/** Link to the licence text, or null when the licence has no standard page (public domain). */
export function licenceUrl(lic: string): string | null {
  const m = /^CC BY(-SA)? ([234])\.0$/i.exec(lic.trim());
  if (m) return `https://creativecommons.org/licenses/by${m[1] ? "-sa" : ""}/${m[2]}.0/`;
  if (/^CC0/i.test(lic)) return "https://creativecommons.org/publicdomain/zero/1.0/";
  return null;
}

const clean = (s: string, n: number) => s.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&[a-z#0-9]+;/gi, " ").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);

/** The best photo whose file title holds every distinctive word of the place name (at most 3 words are required). */
export function pickCommons(placeName: string, pages: CommonsPage[]): CommonsPick | null {
  const need = nameWords(placeName).slice(0, 3);
  if (!need.length) return null;
  const kind = kindWord(placeName);
  let best: CommonsPick | null = null, bestRank = 9;
  for (const pg of pages) {
    const ii = pg?.imageinfo?.[0];
    if (!ii || typeof pg.title !== "string") continue;
    if (ii.mime !== "image/jpeg" || !(ii.width >= 800) || !(ii.width >= ii.height * 0.9)) continue;
    if (typeof ii.descriptionurl !== "string" || !/^https:\/\/commons\.wikimedia\.org\/wiki\/File:[^\s"<>]+$/.test(ii.descriptionurl)) continue;
    const file = pg.title.replace(/^File:/i, "");
    if (!/^[^\/\\?#%<>"]{3,200}\.jpe?g$/i.test(file)) continue;
    const title = file.replace(/\.(jpe?g)$/i, "");
    if (BAD_TITLE.test(title.toLowerCase())) continue;
    const have = new Set(words(title));
    if (!need.every(w => have.has(w))) continue;
    if (kind && !have.has(kind)) continue;
    const licence = clean(ii.extmetadata?.LicenseShortName?.value ?? "", 30);
    const rank = licenceRank(licence);
    if (rank >= 9 || rank >= bestRank) continue;
    const credit = clean(ii.extmetadata?.Artist?.value ?? "", 80) || "Wikimedia Commons user";
    best = { img: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=640`, page: ii.descriptionurl, credit, licence };
    bestRank = rank;
  }
  return best;
}

type Row = { id: number; place_name: string; lat: number; lng: number };

/** Looks up at most `limit` places that have no photo. A place is looked up once (found or not). */
export async function commonsPhotos(env: Env, limit = 6): Promise<number> {
  const t = now();
  const rows = (await env.DB.prepare(
    `SELECT id, place_name, lat, lng FROM items
     WHERE hidden=0 AND online=0 AND end_at>? AND cm_checked_at IS NULL AND geo_checked_at IS NOT NULL AND geo_img IS NULL AND source IN ('osm','curated')
       AND COALESCE(NULLIF(image_url,''),NULLIF(og_image_url,'')) IS NULL
       AND place_name<>'See map' AND lat<>0
     ORDER BY ((lat-50.83)*(lat-50.83) + ((lng+0.14)*0.63)*((lng+0.14)*0.63)) LIMIT ?`
  ).bind(t, limit * 4).all<Row>()).results ?? [];
  let found = 0, looked = 0;
  for (const r of rows) {
    if (looked >= limit) break;
    if (!nameWords(r.place_name).length) { await env.DB.prepare("UPDATE items SET cm_checked_at=? WHERE id=?").bind(t, r.id).run(); continue; } // too generic: never retried
    if (looked > 0) await new Promise(res => setTimeout(res, 1200));
    looked++;
    try {
      const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=geosearch&ggsnamespace=6&ggslimit=30&ggsradius=${RADIUS_M}&ggscoord=${r.lat}%7C${r.lng}&prop=imageinfo&iiprop=url%7Csize%7Cmime%7Cextmetadata`;
      const res = await fetch(api, { headers: { "user-agent": UA } });
      if (!res.ok) { if (res.status === 429 || res.status >= 500) break; continue; } // busy: try again on a later run
      const d = (await res.json()) as { query?: { pages?: Record<string, CommonsPage> } };
      const pick = pickCommons(r.place_name, Object.values(d.query?.pages ?? {}));
      if (pick) {
        await env.DB.prepare("UPDATE items SET geo_img=?, geo_page=?, geo_credit=?, geo_lic=?, cm_checked_at=? WHERE id=?").bind(pick.img, pick.page, pick.credit, pick.licence, t, r.id).run();
        found++;
      } else await env.DB.prepare("UPDATE items SET cm_checked_at=? WHERE id=?").bind(t, r.id).run();
    } catch { /* network error: try again on a later run */ }
  }
  return found;
}

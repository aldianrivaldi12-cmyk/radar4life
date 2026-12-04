import { now, type Env } from "./index";
import type { Candidate } from "./collector";

/*
  OpenStreetMap: permanent free places across the UK (ODbL, credit shown in the app footer).
  - community fridges and food sharing points: amenity=food_sharing
  - museums and galleries with no entrance fee: tourism=museum|gallery + fee=no
  - little free libraries: amenity=public_bookcase
  - give boxes and free shops: amenity=give_box|freeshop
  - public lending libraries: amenity=library (named, no fee, not private or institutional)
  One Overpass query per day (public-instance guidance asks for caching and rate limiting). Places never expire,
  so each one gets an end date 45 days ahead that is pushed forward whenever the place is seen again.
  A place that disappears from OpenStreetMap leaves the radar when that date passes.
  Set OVERPASS_URL to use another Overpass endpoint.
*/

const UA = "Radar4Life/1.0 (hello@radar4life.com)";
// Public Overpass servers, tried in order (the main one is often overloaded): a Britain and Ireland instance first,
// then the main instance, then private.coffee. See wiki.openstreetmap.org/wiki/Overpass_API for each one's rules.
const ENDPOINTS = [
  "https://overpass.atownsend.org.uk/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const KEEP_DAYS = 45;
const BATCH = 100;           // candidates handed to the pipeline per run (D1 call budget)
const REFRESH_AFTER = 10 * 86400;
// Three small queries instead of one big one: the public servers time out on heavy requests.
const Q = (filter: string) => `[out:json][timeout:60];area["ISO3166-1"="GB"][admin_level=2]->.uk;(${filter}(area.uk););out center tags;`;
const QUERIES = [
  Q('nwr["amenity"="food_sharing"]'),
  Q('nwr["tourism"="museum"]["fee"="no"]'),
  Q('nwr["tourism"="gallery"]["fee"="no"]'),
  Q('nwr["amenity"="public_bookcase"]'),
  Q('nwr["amenity"="give_box"]'),
  Q('nwr["amenity"="freeshop"]'),
  Q('nwr["amenity"="library"]["name"]["fee"!="yes"]["access"!~"private|customers|permit|no"]'),
];
// Only public lending libraries: not university, college, school, hospital or prison libraries.
const NOT_PUBLIC_LIBRARY = /universit|college|school|academy|hospital|prison|institute|society|club|museum|church|mobile|toy|tool|seed|reading room/i;

const clean = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");

// The place's own website, only http(s), kept short.
function siteOf(tags: Record<string, unknown>): string | undefined {
  const raw = clean(tags.website) || clean(tags["contact:website"]);
  if (!raw) return undefined;
  const u = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try { const x = new URL(u); return x.hostname.includes(".") && u.length <= 300 ? x.toString() : undefined; } catch { return undefined; }
}
// A photo only when the tag points at a file on Wikimedia Commons (free licences). The credit link goes to the file page, which names author and licence.
function photoOf(tags: Record<string, unknown>): { imageUrl: string; imagePage: string } | null {
  const tag = clean(tags.wikimedia_commons);
  const viaImage = /commons\.wikimedia\.org\/wiki\/(File:[^?#]+)/i.exec(clean(tags.image))?.[1];
  const file = /^File:.{3,200}$/.test(tag) ? tag : viaImage ? decodeURIComponent(viaImage) : "";
  if (!file) return null;
  const name = file.slice(5).replace(/ /g, "_");
  return {
    imageUrl: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}?width=640`,
    imagePage: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name)}`,
  };
}

const WD = new Map<string, string>(); // extId -> Wikidata id, from the place's own OpenStreetMap tag
// Each place gets its own end date, 45 to 59 days ahead (fixed per place), so a failed refresh never empties the radar on one day.
const spread = (extId: string) => { let h = 0; for (const ch of extId) h = (h * 31 + ch.charCodeAt(0)) % 15; return h * 86400; };
function toCandidate(el: any, end: number): Candidate | null {
  const tags = el?.tags ?? {};
  const lat = Number(el.lat ?? el.center?.lat), lng = Number(el.lon ?? el.center?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const name = clean(tags.name);
  let title: string, category: Candidate["category"], value: string;
  if (tags.amenity === "food_sharing") { title = name || "Community fridge"; category = "food"; value = "Free food"; }
  else if (tags.amenity === "public_bookcase") { title = name || "Free book swap"; category = "entertainment"; value = "Free books"; }
  else if (tags.tourism === "museum" || tags.tourism === "gallery") {
    if (!name) return null; // an unnamed museum is not useful to anyone
    title = `${name}: free entry`; category = "entertainment"; value = "Free entry";
  } else if (tags.amenity === "give_box") { title = name || "Free give box"; category = "community"; value = "Free items"; }
  else if (tags.amenity === "freeshop") { title = name || "Free shop"; category = "community"; value = "Free items"; }
  else if (tags.amenity === "library") {
    if (!name || NOT_PUBLIC_LIBRARY.test(name) || NOT_PUBLIC_LIBRARY.test(clean(tags.operator))) return null;
    if (!/librar/i.test(name)) return null;
    title = `${name}: free to use`; category = "community"; value = "Free to use";
  } else return null;
  const street = [clean(tags["addr:housenumber"]), clean(tags["addr:street"])].filter(Boolean).join(" ");
  const town = clean(tags["addr:city"]) || clean(tags["addr:town"]);
  const place = name || [street, town].filter(Boolean).join(", ") || "See map";
  const qid = clean(tags.wikidata);
  if (/^Q\d{1,12}$/.test(qid)) WD.set(`${el.type}/${el.id}`, qid);
  return {
    extId: `${el.type}/${el.id}`,
    type: "free", category, title, placeName: place,
    postcode: clean(tags["addr:postcode"]) || undefined,
    lat, lng, endAt: end + spread(`${el.type}/${el.id}`), valueLabel: value,
    sourceUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
    website: siteOf(tags),
    hours: clean(tags.opening_hours).slice(0, 250) || undefined,
    ...(photoOf(tags) ?? {}),
  };
}

// Wikidata (CC0) often holds the official website (P856) and a Commons photo (P18) for museums and galleries that
// OpenStreetMap lacks. Only filled in where OpenStreetMap has nothing. "" = looked, nothing there.
async function enrichWikidata(batch: Candidate[]) {
  const todo = batch.filter(c => WD.has(c.extId) && (!c.website || !c.imageUrl));
  for (let i = 0; i < todo.length; i += 50) {
    const part = todo.slice(i, i + 50);
    try {
      const r = await fetch("https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&ids=" + part.map(c => WD.get(c.extId)).join("|"),
        { headers: { "user-agent": UA } });
      if (!r.ok) continue;
      const ents = ((await r.json()) as any)?.entities ?? {};
      const pick = (claims: any[] | undefined) => (claims ?? []).find(x => x.rank !== "deprecated" && x.mainsnak?.snaktype === "value")?.mainsnak?.datavalue?.value;
      for (const c of part) {
        const cl = ents[WD.get(c.extId)!]?.claims ?? {};
        if (!c.website) {
          const w = pick(cl.P856);
          if (typeof w === "string" && /^https?:\/\//i.test(w) && w.length <= 300) c.website = w;
        }
        if (!c.imageUrl) {
          const f = pick(cl.P18);
          if (typeof f === "string" && f.length >= 3 && f.length <= 200) {
            const name = f.replace(/ /g, "_");
            c.imageUrl = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}?width=640`;
            c.imagePage = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name)}`;
          }
        }
      }
    } catch { /* try again on a later run */ }
  }
}

// Websites from OpenStreetMap can be long gone. Each new site gets one quick request; only a clear "not found" (404/410)
// drops it. Slow, blocked (403/429), unreachable or unsure sites are kept. A dropped site is stored as "".
async function checkSites(batch: Candidate[]) {
  await Promise.all(batch.filter(c => c.website).map(async c => {
    const ask = async (method: string) => {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 6000);
      try { return await fetch(c.website!, { method, redirect: "follow", signal: ctl.signal, headers: { "user-agent": UA } }); }
      finally { clearTimeout(timer); }
    };
    try {
      let r = await ask("HEAD");
      if (r.status === 405 || r.status === 501 || r.status === 404) r = await ask("GET"); // some servers refuse HEAD
      if (r.status === 404 || r.status === 410) c.website = "";
    } catch { /* a timeout, TLS or network error from the Worker is not proof the site is gone: keep it */ }
  }));
}

// OpenStreetMap tags can point at files that were renamed or deleted on Commons, so every photo is checked with one
// Commons API call per 50 files before it is saved. A missing file is stored as "" (checked, no photo) so it is not retried each run.
async function checkPhotos(batch: Candidate[]) {
  const withPhoto = batch.filter(c => c.imagePage);
  for (let i = 0; i < withPhoto.length; i += 50) {
    const part = withPhoto.slice(i, i + 50);
    const titleOf = (c: Candidate) => decodeURIComponent((c.imagePage!.split("/wiki/")[1] ?? "").replace(/#nearby$/, "")).replace(/_/g, " ");
    try {
      const r = await fetch("https://commons.wikimedia.org/w/api.php?action=query&format=json&redirects=1&titles=" + encodeURIComponent(part.map(titleOf).join("|")),
        { headers: { "user-agent": UA } });
      if (!r.ok) continue;
      const d = (await r.json()) as any;
      const missing = new Set<string>(Object.values<any>(d?.query?.pages ?? {}).filter(p => "missing" in p || "invalid" in p).map(p => p.title as string));
      const moved = new Map<string, string>((d?.query?.redirects ?? []).map((x: any) => [x.from as string, x.to as string]));
      for (const c of part) {
        const t = titleOf(c);
        if (missing.has(moved.get(t) ?? t)) { c.imageUrl = ""; c.imagePage = undefined; }
      }
    } catch { /* leave the photos as they are; the app hides a broken picture */ }
  }
}


// Many places have no photo of their own. Wikimedia Commons (free licences, author credited on the file page) holds geotagged photos,
// so a photo taken within 50 m of the place is used and marked "nearby" (the page link ends in #nearby, the app says so).
// One request per place, so only PHOTO_PER_RUN places are looked up each run. No photo found is stored as "" so it is not asked again.
const PHOTO_PER_RUN = 40;
const NOT_A_PHOTO = /map|logo|diagram|plan\b|sign\b|poster|screenshot|flag|coat of arms|\.svg|\.pdf|\.tif|chart|graph|scan|document/i;
async function enrichNearbyPhotos(batch: Candidate[]) {
  const todo = batch.filter(c => c.imageUrl === undefined && Number.isFinite(c.lat) && Number.isFinite(c.lng)).slice(0, PHOTO_PER_RUN);
  await Promise.all(todo.map(async c => {
    try {
      const r = await fetch("https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=geosearch&ggsnamespace=6&ggsradius=50&ggslimit=8"
        + `&ggscoord=${c.lat}%7C${c.lng}&prop=imageinfo&iiprop=url%7Cmime&iiurlwidth=640`, { headers: { "user-agent": UA } });
      if (!r.ok) return; // try again next run
      const d = (await r.json()) as any;
      const pages = Object.values<any>(d?.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
      const pick = pages.find(p => p?.imageinfo?.[0]?.mime === "image/jpeg" && !NOT_A_PHOTO.test(String(p.title)));
      if (!pick) { c.imageUrl = ""; return; }
      const name = String(pick.title).replace(/^File:/, "").replace(/ /g, "_");
      c.imageUrl = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}?width=640`;
      c.imagePage = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name)}#nearby`;
    } catch { /* leave it for the next run */ }
  }));
}

// Unnamed fridges and book swaps often have no address, and most places have no postcode tag. postcodes.io (open data, no key)
// turns coordinates into the nearest postcode, ward and district, 100 places per request. Only fills what is missing.
export async function enrichArea(batch: Candidate[]) {
  const todo = batch.filter(c => (!c.postcode || c.placeName === "See map") && c.lat != null && c.lng != null);
  for (let i = 0; i < todo.length; i += 100) {
    const part = todo.slice(i, i + 100);
    try {
      const r = await fetch("https://api.postcodes.io/postcodes", {
        method: "POST",
        headers: { "user-agent": UA, "content-type": "application/json" },
        body: JSON.stringify({ geolocations: part.map(c => ({ longitude: c.lng, latitude: c.lat, radius: 2000, limit: 1 })) }),
      });
      if (!r.ok) continue;
      const res = ((await r.json()) as any)?.result;
      if (!Array.isArray(res)) continue;
      part.forEach((c, k) => {
        const hit = res[k]?.result?.[0];
        if (!hit?.postcode) return;
        if (!c.postcode) c.postcode = String(hit.postcode);
        if (c.placeName === "See map") {
          const area = [hit.admin_ward, hit.admin_district].filter((x: unknown) => typeof x === "string" && x).join(", ");
          c.placeName = area || String(hit.postcode);
        }
      });
    } catch { /* leave the address as it is; tried again on a later run */ }
  }
}

export async function fetchOsm(env: Env): Promise<Candidate[]> {
  const t = now();
  // Throttle through oa_cursor (feed 'osm'): `next` holds how many places still wait for saving, or "err" after a failure.
  // Run again at once while a backlog remains, otherwise once every 20 hours. After a failure wait an hour.
  const cur = await env.DB.prepare("SELECT next, updated FROM oa_cursor WHERE feed='osm'").first<{ next: string; updated: number }>();
  if (cur) {
    if (cur.next === "err" && t - cur.updated < 3600) return [];
    if (cur.next === "0" && t - cur.updated < 20 * 3600) return [];
  }
  const mark = (next: string) =>
    env.DB.prepare("INSERT OR REPLACE INTO oa_cursor (feed, next, updated) VALUES ('osm', ?, ?)").bind(next, t).run();

  let els: any[] = [];
  let ok = 0, lastErr = "no server answered";
  const servers = env.OVERPASS_URL ? [env.OVERPASS_URL] : ENDPOINTS;
  for (const q of QUERIES) {
    for (const url of servers) {
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "user-agent": UA, "content-type": "application/x-www-form-urlencoded" },
          body: "data=" + encodeURIComponent(q),
        });
        if (!r.ok) { lastErr = `Overpass HTTP ${r.status}`; continue; }
        const d = (await r.json()) as any;
        if (!Array.isArray(d?.elements)) { lastErr = "Overpass sent an unreadable answer"; continue; }
        els = els.concat(d.elements); ok++;
        break;
      } catch (e) { lastErr = e instanceof Error ? e.message : String(e); }
    }
  }
  if (!ok || !els.length) { await mark("err"); throw new Error(lastErr); }
  if (ok < QUERIES.length) lastErr = `only ${ok} of ${QUERIES.length} queries answered`; // partial data still helps; unseen places simply wait for the next run

  const seen = new Map<string, { c: number; w: string | null; h: string | null; im: string | null; pc: string; pn: string }>();
  const rows = await env.DB.prepare("SELECT m.ext_id AS id, i.checked_at AS c, i.website AS w, i.hours AS h, i.image_url AS im, i.postcode AS pc, i.place_name AS pn FROM ext_map m JOIN items i ON i.id=m.item_id WHERE m.source='osm'")
    .all<{ id: string; c: number; w: string | null; h: string | null; im: string | null; pc: string; pn: string }>();
  for (const x of rows.results ?? []) seen.set(x.id, x);

  const end = t + KEEP_DAYS * 86400;
  let photoQuota = PHOTO_PER_RUN;
  const fresh: Candidate[] = [], stale: Candidate[] = [], changed: Candidate[] = [];
  for (const el of els) {
    const c = toCandidate(el, end);
    if (!c) continue;
    const old = seen.get(c.extId);
    if (old === undefined) fresh.push(c);
    // saved again when it is old, or when OpenStreetMap now has a website or photo we have not stored
    else if ((c.website && old.w !== "" && old.w !== c.website) || (c.imageUrl && old.im !== "" && old.im !== c.imageUrl)
      || (c.hours && old.h !== c.hours)
      || (WD.has(c.extId) && (old.w == null || old.im == null))) changed.push(c); // new tag, or never looked up on Wikidata
    else if (old.im == null && photoQuota > 0 && t - old.c > 1800) { photoQuota--; changed.push(c); } // never looked for a nearby photo
    else if ((old.pc === "-" || old.pn === "See map") && t - old.c > 6 * 3600) changed.push(c); // no postcode or area yet: fill it in (retried at most every 6 hours)
    else if (t - old.c > REFRESH_AFTER) stale.push(c);
  }
  // Home market first: places nearest Brighton are saved before the rest of the UK.
  const d2 = (c: Candidate) => (c.lat! - 50.83) ** 2 + ((c.lng! + 0.14) * 0.63) ** 2;
  fresh.sort((a, b) => d2(a) - d2(b));
  stale.sort((a, b) => (seen.get(a.extId)?.c ?? 0) - (seen.get(b.extId)?.c ?? 0)); // the longest-unseen places are refreshed first
  changed.sort((a, b) => d2(a) - d2(b));
  const all = [...changed, ...fresh, ...stale]; // places that gained a website or photo come first
  await mark(String(Math.max(0, all.length - BATCH)));
  const out = all.slice(0, BATCH);
  await enrichWikidata(out);
  await enrichArea(out);
  await enrichNearbyPhotos(out);
  await Promise.all([checkPhotos(out), checkSites(out)]);
  for (const c of out) if (WD.has(c.extId)) { c.website ??= ""; c.imageUrl ??= ""; } // looked up: do not ask again every run
  return out;
}

// Places that still have no area name or postcode are fixed straight from the database, so this does not depend on the
// public Overpass servers (often busy). 100 places per run, nearest postcode within 2 km; places with no postcode that close are skipped.
export async function fixAreas(env: Env): Promise<number> {
  const rows = (await env.DB.prepare("SELECT id, lat, lng, postcode, place_name FROM items WHERE source='osm' AND (place_name='See map' OR postcode='-') AND checked_at < ? ORDER BY checked_at LIMIT 100")
    .bind(now() - 6 * 3600).all<{ id: number; lat: number; lng: number; postcode: string; place_name: string }>()).results ?? [];
  if (!rows.length) return 0;
  let done = 0;
  try {
    const r = await fetch("https://api.postcodes.io/postcodes", {
      method: "POST",
      headers: { "user-agent": UA, "content-type": "application/json" },
      body: JSON.stringify({ geolocations: rows.map(x => ({ longitude: x.lng, latitude: x.lat, radius: 2000, limit: 1 })) }),
    });
    const res = r.ok ? ((await r.json()) as any)?.result : null;
    const stmts: D1PreparedStatement[] = [];
    if (Array.isArray(res)) rows.forEach((x, k) => {
      const hit = res[k]?.result?.[0];
      const t = now();
      if (!hit?.postcode) { stmts.push(env.DB.prepare("UPDATE items SET checked_at=? WHERE id=?").bind(t, x.id)); return; } // tried: wait 6 hours before the next try
      const area = [hit.admin_ward, hit.admin_district].filter((v: unknown) => typeof v === "string" && v).join(", ");
      stmts.push(env.DB.prepare("UPDATE items SET postcode=CASE WHEN postcode='-' THEN ? ELSE postcode END, place_name=CASE WHEN place_name='See map' THEN ? ELSE place_name END, checked_at=? WHERE id=?")
        .bind(String(hit.postcode), area || String(hit.postcode), t, x.id));
      done++;
    });
    if (stmts.length) await env.DB.batch(stmts);
  } catch { /* try again on a later run */ }
  return done;
}

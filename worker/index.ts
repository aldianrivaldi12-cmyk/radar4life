import * as Sentry from "@sentry/cloudflare";
import { runCollectors, OSM_ADAPTERS } from "./collector";
import { fixAreas } from "./osm";
import { geographPhotos } from "./geograph";
import { commonsPhotos } from "./commons";
import { BRAND_SCHEMA, backfillBrandLogos, brandDomain, serveBrand } from "./brand";
import { boxCity, boxPage, kitPage, pickForBox, posterPage } from "./box";
import { OUTDOOR_SCHEMA, outdoorPlaces } from "./outdoors";
import { OA_SCHEMA } from "./openactive";
import { dropRepeats } from "./repeats";
import { FUEL_SCHEMA, fuelApi, syncFuel } from "./fuel";
import { KIDS_SCHEMA, kidPlaces } from "./kids";
import { SKY_SCHEMA, skyFor } from "./sky";
import { CHECK_SCHEMA, answerFind, checkOffers } from "./checker";
import { explore } from "./explore";
import { edit, fresh, pull } from "./editor";
import { AIR_SCHEMA, air, cardFor, dayFive, dayPosts, filmed, londonNow, telegramFind, telegramReady, telegramState, telegramUse, testTelegram } from "./speaker";
import { readBranchItemId } from "./chains";
import { BRANCH_SCHEMA, branchItemsById, chainMarks, nearBranches, nearestBranches, syncBranches } from "./branches";
import { SPORT_SCHEMA, sportTile } from "./sport";
import { CITIES } from "../src/cities";
import { KID_CHAINS, ukDate } from "../src/kids.ts";
import { kidsWeek } from "../src/kidsWeek.ts";
import { kidItems, kidStar, kidsSvg } from "./kidsCard";
import { fridayStar, fridayTick, headerSvg, issueFor, issues, mailHtml } from "./friday";
import { cat6Of, expandCatsForDb, resolveLegacyCat } from "../src/categories";
import { draw, film, drawing } from "./draw";
import { DEPTS, putAside, type Deps } from "./departments";
import { JOBS, MACHINES, OFFICE_SCHEMA, addPushDevice, deptTick, guard, isPaused, officeFeed, officeTick, pushAdmin, removePushDevice, setJob, setPaused, stamp } from "./office";
import { notifyAll, pushReady } from "./push";
import { FOLDER_PAGES, KIDS_ROUTES, SEO_ROUTES, type SeoItem, PAGE_SEO, dropFromSitemap, seoCity, seoPath, seoTopic, withKids, withPageMeta, withThreadMeta, withSeo } from "./seo";
import { AUTH_MIGRATIONS, AUTH_SCHEMA, Safe, addPoints, cleanup, handleAuth, isTrusted, limited, ipKey, readJson, sameOrigin, timingSafeEqual, currentUser } from "./auth";
import { BUSINESS_SCHEMA, expireBusinessPosts, listModerationQueue, manageBlocklist, reportBusinessPost, requestMagicLink, reviewBusinessPost, submitBusinessPost, verifyMagicLink } from "./business";
import { getFeedSessions } from "./sessions";
import { askOf, threadKey } from "../src/talk.ts";
import { FEED_MIGRATIONS, FEED_SCHEMA, answerPoll, feedTalk, getFeed, listFeedCommentModeration, listFeedComments, postFeedComment, reportFeedComment, reviewFeedComment, voteFeed } from "./feed";
import { OG_MIGRATIONS, OG_SCHEMA, backfillOgImages, resolveOgImageCached } from "./og";
import { IMG_SCHEMA, imgProxyPath, manageImgBlock, serveImage } from "./imgproxy";

export interface Env {
  TELEGRAM_TOKEN?: string; TELEGRAM_CHAT?: string; // the speaker's official door to the Telegram channel; without them it stays silent there
  DB: D1Database; ASSETS: Fetcher; ADMIN_TOKEN?: string; TICKETMASTER_KEY?: string; PIXABAY_KEY?: string; PIXABAY_VIDEO_KEY?: string;
  TICKTS_ON?: string;
  OVERPASS_URL?: string;
  SENTRY_DSN?: string;
  AWIN_TOKEN?: string;
  AWIN_PUBLISHER_ID?: string; VAPID_PUBLIC?: string; VAPID_PRIVATE?: string; VAPID_SUBJECT?: string; GOOGLE_CLIENT_ID?: string;
  GEOGRAPH_KEY?: string; FUEL_CLIENT_ID?: string; FUEL_CLIENT_SECRET?: string; FUEL_API_BASE?: string; TURNSTILE_SECRET?: string; BEEHIIV_API_KEY?: string }

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS subscribers (email TEXT PRIMARY KEY, area TEXT NOT NULL DEFAULT 'brighton', created_at INTEGER NOT NULL, ip_hash TEXT NOT NULL, consent TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS items (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, category TEXT NOT NULL, title TEXT NOT NULL, place_name TEXT NOT NULL, postcode TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, start_at INTEGER NOT NULL, end_at INTEGER NOT NULL, value_label TEXT NOT NULL DEFAULT '', saving_pence INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT 'manual', source_url TEXT, checked_at INTEGER NOT NULL, sponsored INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, online INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS idx_items_end ON items (end_at)`,
  `CREATE TABLE IF NOT EXISTS reports (item_id INTEGER NOT NULL, device_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (item_id, device_id))`,
  `CREATE TABLE IF NOT EXISTS postcode_cache (postcode TEXT PRIMARY KEY, lat REAL NOT NULL, lng REAL NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_items_geo ON items (lat, lng)`,
  `CREATE INDEX IF NOT EXISTS idx_items_created ON items (created_at)`,
  `CREATE TABLE IF NOT EXISTS ext_map (source TEXT NOT NULL, ext_id TEXT NOT NULL, item_id INTEGER NOT NULL, PRIMARY KEY (source, ext_id))`,
  `CREATE INDEX IF NOT EXISTS idx_ext_item ON ext_map (item_id)`,
  `CREATE TABLE IF NOT EXISTS submissions (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, category TEXT NOT NULL, title TEXT NOT NULL, place_name TEXT NOT NULL, postcode TEXT NOT NULL, value_label TEXT NOT NULL DEFAULT '', duration_sec INTEGER NOT NULL, source_url TEXT, contact TEXT, device_id TEXT NOT NULL, ip_hash TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_sub_status ON submissions (status, created_at)`,
  // Venue logos: tiny images (128 px) sent with an offer. A new logo is a new row, so its address can be cached for good.
  `CREATE TABLE IF NOT EXISTS venue_logos (id INTEGER PRIMARY KEY AUTOINCREMENT, venue_key TEXT NOT NULL, mime TEXT NOT NULL, data TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_logo_venue ON venue_logos (venue_key, id)`,
  `CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, radius REAL NOT NULL, cats TEXT NOT NULL DEFAULT '', last_sent_at INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_sent (endpoint TEXT NOT NULL, item_id INTEGER NOT NULL, PRIMARY KEY (endpoint, item_id))`,
  `CREATE TABLE IF NOT EXISTS source_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, source TEXT NOT NULL, ran_at INTEGER NOT NULL, fetched INTEGER NOT NULL DEFAULT 0, saved INTEGER NOT NULL DEFAULT 0, skipped INTEGER NOT NULL DEFAULT 0, error TEXT)`,
  `CREATE TABLE IF NOT EXISTS hits (day TEXT NOT NULL, path TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path))`,
  `CREATE TABLE IF NOT EXISTS confirms (item_id INTEGER NOT NULL, device_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (item_id, device_id))`,
  `CREATE TABLE IF NOT EXISTS heat (item_id INTEGER NOT NULL, device_id TEXT NOT NULL, v INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (item_id, device_id))`,
  `CREATE INDEX IF NOT EXISTS idx_heat_item ON heat (item_id)`,
  `CREATE TABLE IF NOT EXISTS misses (day TEXT NOT NULL, q TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, q))`,
  `CREATE TABLE IF NOT EXISTS outs (day TEXT NOT NULL, source TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, source))`,
  `CREATE TABLE IF NOT EXISTS photo_cache (q TEXT PRIMARY KEY, src TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ideas (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', nick TEXT NOT NULL DEFAULT '', device_id TEXT NOT NULL, created_at INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS idea_votes (idea_id INTEGER NOT NULL, device_id TEXT NOT NULL, PRIMARY KEY (idea_id, device_id))`,
  `CREATE TABLE IF NOT EXISTS idea_reports (idea_id INTEGER NOT NULL, device_id TEXT NOT NULL, PRIMARY KEY (idea_id, device_id))`,
  `CREATE TABLE IF NOT EXISTS visits_from (day TEXT NOT NULL, src TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, src))`,
  ...OUTDOOR_SCHEMA,
  ...OA_SCHEMA,
  ...FUEL_SCHEMA,
  ...KIDS_SCHEMA,
  ...SKY_SCHEMA, ...CHECK_SCHEMA, ...AIR_SCHEMA,
  ...BRANCH_SCHEMA,
  ...SPORT_SCHEMA,
  ...OFFICE_SCHEMA,
  ...BUSINESS_SCHEMA,
  ...FEED_SCHEMA,
  ...OG_SCHEMA,
  ...BRAND_SCHEMA,
  ...IMG_SCHEMA,
];
let schemaReady = false;
let lastRouteCall = 0; // time of the last call to the routing server from this Worker instance
// Columns added after launch. SQLite has no "ADD COLUMN IF NOT EXISTS", so a repeat run is allowed to fail quietly.
const ITEMS_DEF = `id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, category TEXT NOT NULL, title TEXT NOT NULL, place_name TEXT NOT NULL, postcode TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, start_at INTEGER NOT NULL, end_at INTEGER NOT NULL, official_end_at INTEGER, recheck_at INTEGER, value_label TEXT NOT NULL DEFAULT '', saving_pence INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT 'manual', source_url TEXT, checked_at INTEGER NOT NULL, sponsored INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, online INTEGER NOT NULL DEFAULT 0, website TEXT, image_url TEXT, image_page TEXT, hours TEXT`;
const ITEM_COLS = "id,type,category,title,place_name,postcode,lat,lng,start_at,end_at,official_end_at,recheck_at,value_label,saving_pence,source,source_url,checked_at,sponsored,hidden,created_at,online,website,image_url,image_page,hours";
const INDEXES = [
  "CREATE INDEX IF NOT EXISTS idx_items_end ON items (end_at)",
  "CREATE INDEX IF NOT EXISTS idx_items_geo ON items (lat, lng)",
  "CREATE INDEX IF NOT EXISTS idx_items_created ON items (created_at)",
  "CREATE INDEX IF NOT EXISTS idx_items_online ON items (online, end_at)",
];
const MIGRATIONS = [
  "ALTER TABLE items ADD COLUMN online INTEGER NOT NULL DEFAULT 0",
  "ALTER TABLE items ADD COLUMN logo_id INTEGER",
  "ALTER TABLE submissions ADD COLUMN logo TEXT",
  "ALTER TABLE submissions ADD COLUMN online INTEGER NOT NULL DEFAULT 0",
  "ALTER TABLE items ADD COLUMN website TEXT",
  "ALTER TABLE items ADD COLUMN image_url TEXT",
  "ALTER TABLE items ADD COLUMN image_page TEXT",
  "ALTER TABLE items ADD COLUMN hours TEXT",
  "ALTER TABLE items ADD COLUMN geo_img TEXT",
  "ALTER TABLE items ADD COLUMN geo_page TEXT",
  "ALTER TABLE items ADD COLUMN geo_credit TEXT",
  "ALTER TABLE items ADD COLUMN geo_checked_at INTEGER",
  "ALTER TABLE items ADD COLUMN geo_lic TEXT",
  "ALTER TABLE items ADD COLUMN cm_checked_at INTEGER",
  "ALTER TABLE oa_series ADD COLUMN price REAL NOT NULL DEFAULT 0",
  "ALTER TABLE items ADD COLUMN official_end_at INTEGER",
  "ALTER TABLE items ADD COLUMN recheck_at INTEGER",
  ...FEED_MIGRATIONS,
  ...OG_MIGRATIONS,
];
async function migrate(env: Env) {
  await env.DB.batch([...SCHEMA, ...AUTH_SCHEMA].map(q => env.DB.prepare(q)));
  for (const m of [...MIGRATIONS, ...AUTH_MIGRATIONS]) { try { await env.DB.prepare(m).run(); } catch { /* column already there */ } }
  // Early versions locked type and category with CHECK rules. SQLite cannot drop those, so rebuild the table once.
  const row = await env.DB.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='items'").first<{ sql: string }>();
  if (row?.sql?.includes("CHECK")) {
    await env.DB.batch([
      env.DB.prepare("DROP INDEX IF EXISTS idx_items_end"), env.DB.prepare("DROP INDEX IF EXISTS idx_items_geo"),
      env.DB.prepare("DROP INDEX IF EXISTS idx_items_created"), env.DB.prepare("DROP INDEX IF EXISTS idx_items_online"),
      env.DB.prepare("ALTER TABLE items RENAME TO items_old"),
      env.DB.prepare(`CREATE TABLE items (${ITEMS_DEF})`),
      env.DB.prepare(`INSERT INTO items (${ITEM_COLS}) SELECT ${ITEM_COLS} FROM items_old`),
      env.DB.prepare("DROP TABLE items_old"),
    ]);
  }
  await env.DB.batch(INDEXES.map(q => env.DB.prepare(q)));
}
// The tables are only set up when their definition changed; otherwise one quick read is enough.
// Never share a promise between requests here: a Worker cannot wait for work that another visitor's finished request started,
// and doing so made about half of the /api calls fail when several came close together (21 Dec 2026).
const SCHEMA_V = (() => { let h = 5381; for (const c of [...SCHEMA, ...AUTH_SCHEMA, ...MIGRATIONS, ...AUTH_MIGRATIONS, ...INDEXES].join(";")) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); })();
export async function ensureSchema(env: Env): Promise<void> {
  if (schemaReady) return;
  const seen = await env.DB.prepare("SELECT v FROM office_state WHERE k='schema'").first<{ v: string }>().catch(e => { if (/no such table/i.test(String(e))) return null; throw e; });
  if (seen?.v !== SCHEMA_V) {
    await migrate(env);
    await env.DB.prepare("INSERT INTO office_state (k,v) VALUES ('schema',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(SCHEMA_V).run();
  }
  schemaReady = true;
}

const TYPES = ["free", "coupons", "deals", "clearance", "events"];
const CATS = ["food", "supermarket", "shopping", "fashion", "beauty", "home", "tech", "travel", "entertainment", "tickets", "family", "fuel", "services", "bills", "community", "freebies"];
const AUTO_HIDE_REPORTS = 3;
const MIN_ITEMS_FOR_SCORE = 10;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export const now = () => Math.floor(Date.now() / 1000);

export function miles(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 3958.8, rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
export const normPostcode = (p: string) => p.toUpperCase().replace(/\s+/g, "");

export async function geocode(env: Env, raw: string) {
  const pc = normPostcode(raw);
  const hit = await env.DB.prepare("SELECT lat,lng FROM postcode_cache WHERE postcode=?").bind(pc).first<{ lat: number; lng: number }>();
  if (hit) return hit;
  const r = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(pc)}`);
  if (!r.ok) throw new Safe("Postcode not found");
  const d = (await r.json()) as { result?: { latitude: number; longitude: number } };
  if (!d.result) throw new Safe("Postcode not found");
  const out = { lat: d.result.latitude, lng: d.result.longitude };
  await env.DB.prepare("INSERT OR REPLACE INTO postcode_cache (postcode,lat,lng) VALUES (?,?,?)").bind(pc, out.lat, out.lng).run();
  return out;
}

// "Winchester", "BN1" or "BN1 1AA" to a point on the map (postcodes.io: ONS and OS open data, no key).
async function findPlace(q: string): Promise<{ name: string; lat: number; lng: number; zoom: number } | null> {
  const pc = normPostcode(q), base = "https://api.postcodes.io";
  const get = async (path: string) => { const r = await fetch(base + path); return r.ok ? ((await r.json()) as { result?: any }).result : null; };
  if (/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(pc)) { const x = await get(`/postcodes/${pc}`); return x ? { name: x.postcode, lat: x.latitude, lng: x.longitude, zoom: 15 } : null; }
  if (/^[A-Z]{1,2}\d[A-Z\d]?$/.test(pc)) { const x = await get(`/outcodes/${pc}`); return x ? { name: x.outcode, lat: x.latitude, lng: x.longitude, zoom: 13 } : null; }
  const list: any[] = (await get(`/places?q=${encodeURIComponent(q)}&limit=20`)) ?? [];
  const size = ["City", "Town", "Suburban Area", "Village"], rank = (x: any) => { const i = size.indexOf(x.local_type); return (x.name_1?.toLowerCase() === q.toLowerCase() ? 0 : 10) + (i < 0 ? 9 : i); };
  const x = list.sort((a, b) => rank(a) - rank(b))[0];
  return x ? { name: x.name_1, lat: x.latitude, lng: x.longitude, zoom: x.local_type === "City" ? 12 : 13 } : null;
}

async function isAdmin(req: Request, env: Env) {
  const t = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!env.ADMIN_TOKEN || !t) return false;
  // Only wrong guesses count. After 20 wrong tries in 15 minutes the address is blocked, even for the right token.
  const key = `adm:${await ipKey(req)}`;
  const row = await env.DB.prepare("SELECT n FROM rate_limits WHERE k=? AND reset_at>?").bind(key, now()).first<{ n: number }>();
  if ((row?.n ?? 0) >= 20) throw new Safe("Too many attempts. Try again later.", 429);
  if (timingSafeEqual(t, env.ADMIN_TOKEN)) return true;
  await limited(env, key, 20, 900);
  return false;
}

type Row = Record<string, any>;

type Box = { minLat: number; maxLat: number; minLng: number; maxLng: number };
let scoreCache: { at: number; score: Record<string, number | null> } | null = null;

async function sourceScores(env: Env) {
  const t = now();
  if (scoreCache && t - scoreCache.at < 300) return scoreCache.score;
  const stats = (await env.DB.prepare(
    `SELECT source, COUNT(*) AS n,
       SUM(CASE WHEN (SELECT COUNT(*) FROM reports r WHERE r.item_id=items.id)>=? THEN 1 ELSE 0 END) AS bad
     FROM items WHERE created_at>? GROUP BY source`
  ).bind(AUTO_HIDE_REPORTS, t - 30 * 86400).all<Row>()).results;
  const score: Record<string, number | null> = {};
  for (const s of stats) score[s.source] = s.n >= MIN_ITEMS_FOR_SCORE ? Math.round(100 * (1 - s.bad / s.n)) : null;
  scoreCache = { at: t, score };
  return score;
}

// Only reads rows inside the search box, so it stays fast with UK-wide data.
async function liveItems(env: Env, box?: Box, ids?: number[], online = false, type = "", cats: string[] = []) {
  const t = now();
  let sql = `SELECT i.*, (SELECT COUNT(*) FROM reports r WHERE r.item_id=i.id) AS report_count, (SELECT COUNT(*) FROM confirms c WHERE c.item_id=i.id) AS confirmed, (SELECT COUNT(*) FROM votes v WHERE v.item_id=i.id AND v.result='works') AS worked, (SELECT COUNT(*) FROM votes v WHERE v.item_id=i.id AND v.result='failed') AS failed, (SELECT COUNT(*) FROM heat h WHERE h.item_id=i.id AND h.v=1) AS hot, (SELECT COUNT(*) FROM heat h WHERE h.item_id=i.id AND h.v=-1) AS cold FROM items i WHERE i.hidden=0 AND i.end_at>? AND (i.start_at<=? OR (i.type='events' AND i.start_at<=?))`;
  const args: unknown[] = [t, t, t + 7 * 86400];
  if (ids?.length) { sql += ` AND i.id IN (${ids.map(() => "?").join(",")})`; args.push(...ids); }
  else if (online) { sql += ` AND i.online=1`; }
  else if (box) { sql += ` AND i.lat BETWEEN ? AND ? AND i.lng BETWEEN ? AND ?`; args.push(box.minLat, box.maxLat, box.minLng, box.maxLng); }
  if (!ids?.length && !online && !box) sql += ` AND i.online=0`;
  // Filter before the limit, so a rare kind far down the list is still found on a wide search.
  if (type) { sql += ` AND i.type=?`; args.push(type); }
  const dbCats = expandCatsForDb(cats);
  if (dbCats.length) { sql += ` AND i.category IN (${dbCats.map(() => "?").join(",")})`; args.push(...dbCats); }
  // Sessions are many and end soon, so they get their own room (the nearest ones) and never push offers and places out of the list.
  const near = box && !ids?.length && !online;
  const mid = near ? [(box.minLat + box.maxLat) / 2, (box.minLng + box.maxLng) / 2] : [];
  const sessions = near ? env.DB.prepare(`${sql} AND i.source='openactive' ORDER BY (i.lat-?)*(i.lat-?)+(i.lng-?)*(i.lng-?)*0.36, i.start_at LIMIT 250`).bind(...args, mid[0], mid[0], mid[1], mid[1]).all<Row>() : null;
  if (near) sql += ` AND i.source!='openactive'`;
  sql += ` ORDER BY i.end_at ASC LIMIT ${online ? 300 : 500}`;
  const [found, timed, score] = await Promise.all([env.DB.prepare(sql).bind(...args).all<Row>(), sessions, sourceScores(env)]);
  const rows = timed ? [...found.results, ...timed.results] : found.results;
  const live = dropRepeats(rows.filter(r => r.report_count < AUTO_HIDE_REPORTS) as (Row & Parameters<typeof dropRepeats>[0][number])[]);
  // National chains at their nearest branch. If this part fails, the rest of the list still answers.
  const extra = online ? [] : ids?.length ? await branchItemsById(env, ids, AUTO_HIDE_REPORTS).catch(e => { Sentry.captureException(e); return []; })
    : box ? await nearBranches(env, box, live.filter(r => r.source === "curated").map(r => String(r.place_name)), AUTO_HIDE_REPORTS).catch(e => { Sentry.captureException(e); return []; }) : [];
  live.push(...(extra.filter(x => (!type || x.type === type) && (!dbCats.length || dbCats.includes(x.category))) as unknown as typeof live));
  return { live, score };
}

async function sha(text: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(b)].slice(0, 12).map(x => x.toString(16).padStart(2, "0")).join("");
}
const DURATIONS = [3600, 8 * 3600, 24 * 3600, 3 * 86400, 7 * 86400];
const ONLINE_DURATIONS = [24 * 3600, 3 * 86400, 7 * 86400, 14 * 86400, 30 * 86400];
const MAX_SUBMISSIONS_PER_DAY = 5;

// Turns a reviewed submission into a live offer, marks it approved and rewards the person who sent it.
const venueKey = (place: string, pc: string) => `${place.trim().toLowerCase().replace(/\s+/g, " ")}|${pc.replace(/\s+/g, "").toUpperCase()}`;
// A logo must be a small PNG, JPEG or WebP, and the first bytes must really say so. The browser shrinks it first; this check does not trust the browser.
const LOGO_RE = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
function checkLogo(v: unknown): { mime: string; data: string } | null {
  if (typeof v !== "string" || v.length > 45000) return null;
  const m = LOGO_RE.exec(v); if (!m) return null;
  let head: string; try { head = atob(m[2].slice(0, 24)); } catch { return null; }
  const ok = m[1] === "png" ? head.startsWith("\x89PNG") : m[1] === "jpeg" ? head.startsWith("\xff\xd8\xff") : head.startsWith("RIFF") && head.slice(8, 12) === "WEBP";
  return ok ? { mime: `image/${m[1]}`, data: m[2] } : null;
}
async function publishSubmission(env: Env, sub: Row, withLogo = true) {
  const g = sub.online ? { lat: 0, lng: 0 } : await geocode(env, sub.postcode); // online offers have no place: 0,0 is far outside every search box
  const t = now();
  const og = sub.source_url ? await resolveOgImageCached(env, String(sub.source_url), null, true).catch(() => ({ imageUrl: null })) : { imageUrl: null };
  await env.DB.prepare(
    `INSERT INTO items (type,category,title,place_name,postcode,lat,lng,start_at,end_at,value_label,saving_pence,source,source_url,checked_at,sponsored,hidden,created_at,online,og_image_url,og_checked_at) VALUES (?,?,?,?,?,?,?,?,?,?,0,'community',?,?,0,0,?,?,?,?)`
  ).bind(sub.type, sub.category, sub.title, sub.place_name, sub.postcode, g.lat, g.lng, t, t + sub.duration_sec, sub.value_label || "Offer", sub.source_url, t, t, sub.online ? 1 : 0, og.imageUrl, t).run();
  // A venue that sent a reviewed logo gets it on its community offers; a venue with an earlier logo keeps it on new offers.
  const pcKey = sub.online ? "-" : sub.postcode, key = venueKey(sub.place_name, pcKey), lg = withLogo ? checkLogo(sub.logo) : null;
  if (lg) {
    const r = await env.DB.prepare("INSERT INTO venue_logos (venue_key,mime,data,created_at) VALUES (?,?,?,?)").bind(key, lg.mime, lg.data, t).run();
    await env.DB.prepare("UPDATE items SET logo_id=? WHERE source='community' AND lower(place_name)=lower(?) AND postcode=?").bind(r.meta.last_row_id, sub.place_name, pcKey).run();
  } else {
    const old = await env.DB.prepare("SELECT id FROM venue_logos WHERE venue_key=? ORDER BY id DESC LIMIT 1").bind(key).first<{ id: number }>();
    if (old) await env.DB.prepare("UPDATE items SET logo_id=? WHERE id=(SELECT MAX(id) FROM items WHERE source='community' AND lower(place_name)=lower(?) AND postcode=?)").bind(old.id, sub.place_name, pcKey).run();
  }
  await env.DB.prepare("UPDATE submissions SET status='approved', logo=NULL WHERE id=?").bind(sub.id).run();
  if (sub.user_id) await addPoints(env, sub.user_id, 10);
}

const dto = (r: Row, lat?: number, lng?: number, score?: Record<string, number | null>) => ({
  id: r.id, type: r.type, category: r.category, title: r.title, placeName: r.place_name, postcode: r.postcode,
  lat: r.lat, lng: r.lng, startAt: r.start_at, endAt: r.end_at, officialEndAt: r.official_end_at ?? null, valueLabel: r.value_label, savingPence: r.saving_pence,
  source: r.source, sourceUrl: r.source_url, website: r.website ?? null, imageUrl: r.image_url || r.geo_img || null, ogImageUrl: r.og_image_url ? imgProxyPath("i", r.id, r.og_image_url) : null, logoUrl: r.logo_id ? `/api/logo/${r.logo_id}` : null, imagePage: (r.image_url ? r.image_page : r.geo_page) ?? null, brandDomain: !r.image_url && !r.og_image_url && !r.geo_img && ["curated", "manual", "awin"].includes(r.source) ? brandDomain(r.source_url, r.website) : null, imageCredit: r.image_url ? null : (r.geo_img ? r.geo_credit ?? null : null), imageLicence: r.image_url ? null : (r.geo_img ? r.geo_lic ?? null : null), hours: r.hours ?? null, checkedAt: r.checked_at, postedAt: r.source === "business" ? (r.created_at ?? null) : null, addedAt: r.created_at ?? null, humanVerified: r.source === "business" ? r.checked_at > 0 : true, sponsored: !!r.sponsored,
  online: !!r.online, affiliate: r.source === "awin", worked: r.worked ?? 0, failed: r.failed ?? 0, hot: r.hot ?? 0, cold: r.cold ?? 0, confirmed: r.confirmed ?? 0,
  distanceMiles: !r.online && lat != null && lng != null ? miles(lat, lng, r.lat, r.lng) : null,
  sourceScore: score ? score[r.source] ?? null : null, branch: r.chain ? true : undefined,
});

const API_HEADERS = { "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "x-frame-options": "DENY", "cross-origin-resource-policy": "same-origin" };
const withHeaders = (r: Response) => { const h = new Headers(r.headers); for (const [k, v] of Object.entries(API_HEADERS)) h.set(k, v); return new Response(r.body, { status: r.status, headers: h }); };

// Offers shown in the plain HTML of the home page and city pages (read by search engines).
async function seoItems(env: Env, path: string): Promise<SeoItem[]> {
  await ensureSchema(env);
  const t = now();
  const city = seoCity(path);
  const todayStart = t - (t % 86400);
  const cols = "id,type,category,title,place_name,postcode,start_at,end_at,value_label,source_url,online,COALESCE(og_image_url,image_url) AS img";
  const live = `hidden=0 AND end_at>? AND (type!='events' OR start_at>=?) AND (SELECT COUNT(*) FROM reports r WHERE r.item_id=items.id)<${AUTO_HIDE_REPORTS}`;
  const topic = seoTopic(path);
  if (city) {
    const r = 15, dLng = r / (69 * Math.max(Math.cos((city.lat * Math.PI) / 180), 0.2));
    const own = (await env.DB.prepare(`SELECT ${cols} FROM items WHERE ${live} AND online=0${topic ? " AND type=?" : ""} AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ? ORDER BY start_at ASC LIMIT 15`)
      .bind(t, todayStart, ...(topic ? [topic] : []), city.lat - r / 69, city.lat + r / 69, city.lng - dLng, city.lng + dLng).all<SeoItem>()).results;
    const near = await nearBranches(env, { minLat: city.lat - r / 69, maxLat: city.lat + r / 69, minLng: city.lng - dLng, maxLng: city.lng + dLng }, own.map(i => i.place_name), AUTO_HIDE_REPORTS).catch(() => []);
    return [...own, ...near.filter(i => !topic || i.type === topic)].slice(0, 25);
  }
  return (await env.DB.prepare(`SELECT ${cols} FROM items WHERE ${live} ORDER BY start_at ASC LIMIT 12`).bind(t, todayStart).all<SeoItem>()).results;
}

const CARD_REF = /^(day-\d{4}-\d\d-\d\d|post-\d{1,9})(?:(-wide)?\.png|\.(mp4))$/;
/** GET /api/card/post-7.png, post-7-wide.png and post-7.mp4: the picture of a channel post, still or moving. Only posts that exist, drawn once and then kept by the cache. */
async function serveCard(req: Request, env: Env, ctx: ExecutionContext, name: string): Promise<Response> {
  const own = /^(?:kids-([a-z-]{2,40})|friday-(\d{4}-\d\d-\d\d))\.png$/.exec(name); if (own) return ownCard(req, env, ctx, own[1], own[2]);
  const m = CARD_REF.exec(name); if (!m) return new Response(null, { status: 404 });
  const cache = (caches as unknown as { default: Cache }).default, key = new Request(`${new URL(req.url).origin}/api/card/${name}?v=4`), hit = await cache.match(key); if (hit) return hit;
  await ensureSchema(env); const w = await cardFor(env, dto, m[1]); if (!w) return new Response(null, { status: 404, headers: { "cache-control": "public, max-age=300" } });
  const res = new Response((m[3] ? await film(env, w.card) : await draw(env, w.card, !!m[2])) as unknown as BodyInit, { headers: { "content-type": m[3] ? "video/mp4" : "image/png", "cache-control": "public, max-age=21600", "x-content-type-options": "nosniff" } });
  ctx.waitUntil(cache.put(key, res.clone())); return res;
}
/** /api/card/kids-leeds.png (where kids eat free this week, one a day per city) and friday-2027-01-01.png (the top of that email). */
async function ownCard(req: Request, env: Env, ctx: ExecutionContext, slug?: string, day?: string): Promise<Response> {
  const none = () => new Response(null, { status: 404, headers: { "cache-control": "public, max-age=300" } }), today = ukDate(Date.now()), at = CITIES.findIndex(c => c.slug === slug), city = CITIES[at];
  if (slug && !city) return none();
  const cache = (caches as unknown as { default: Cache }).default, key = new Request(`${new URL(req.url).origin}/api/card/${slug ? `kids-${slug}-${today}` : `friday-${day}`}?v=1`), hit = await cache.match(key); if (hit) return hit;
  await ensureSchema(env); let png: Uint8Array;
  if (city) {
    const picks = kidsWeek(today, await nearestBranches(env, KID_CHAINS, city.lat, city.lng)); if (!picks.length) return none();
    const seed = at + Math.floor(Date.parse(today) / 6048e5); // another star and colour every week, and next door too
    png = await drawing(env, kidStar(seed), kidItems(picks), art => kidsSvg(city.name, city.slug, today, picks, art, seed));
  } else { if (!(await issueFor(env, day!))) return none(); png = await drawing(env, fridayStar(day!), [], art => headerSvg(day!, art)); }
  const res = new Response(png as unknown as BodyInit, { headers: { "content-type": "image/png", "cache-control": `public, max-age=${slug ? 3600 : 86400}`, "x-content-type-options": "nosniff" } });
  ctx.waitUntil(cache.put(key, res.clone())); return res;
}
/** /friday is the newest issue, /friday/2027-01-01 that one. Before the first there is only the sign-up page. */
async function fridayPage(env: Env, u: URL): Promise<Response> {
  await ensureSchema(env); const day = /^\/friday\/(\d{4}-\d\d-\d\d)$/.exec(u.pathname)?.[1], i = day ? await issueFor(env, day) : (await issues(env))[0];
  if (!i) return Response.redirect(`${u.origin}/newsletter`, 302);
  return htmlFresh(new Response(mailHtml(i), { headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex, follow" } }));
}
/** Today's posts for the Office, and which of them move. */
async function onAir(env: Env) { const posts = await dayPosts(env, dto); return { ...(await dayFive(env, dto)), posts, film: await filmed(env, londonNow().day, posts.map(p => p.id)), telegram: await telegramState(env), friday: (await issues(env)).map(i => ({ day: i.day, subject: i.subject }))[0] ?? null }; }
/** A link from a channel post ("?c=post-7") shows that post's picture when an app previews it. */
function withCard(res: Response, u: URL): Response {
  const c = u.searchParams.get("c"); if (!c || !CARD_REF.test(`${c}.png`) || !(res.headers.get("content-type") ?? "").includes("html")) return res;
  const at = `https://radar4life.com/api/card/${c}-wide.png`;
  return new HTMLRewriter().on('meta[property="og:image"], meta[name="twitter:image"]', { element(e) { e.setAttribute("content", at); } }).on("head", { element(e) { e.append('<meta property="og:image:width" content="800"/><meta property="og:image:height" content="420"/>', { html: true }); } }).transform(res);
}

async function pages(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const u = new URL(req.url);
    if (u.pathname.startsWith("/api/")) return withHeaders(await route(req, env, ctx));
    const path = seoPath(u.pathname);
    // 301 redirect legacy 15-category query URLs to the 6-category taxonomy (+ tag=family) while preserving SEO and other params.
    if ((req.method === "GET" || req.method === "HEAD") && (path === "/radar" || path === "/online" || path === "/map")) {
      const rawCat = u.searchParams.get("cat");
      if (rawCat) {
        const res = resolveLegacyCat(rawCat);
        if (res.redirected) {
          const next = new URL(u.toString());
          if (res.cat === "all") next.searchParams.delete("cat"); else next.searchParams.set("cat", res.cat);
          if (res.family) next.searchParams.set("tag", "family");
          return Response.redirect(next.toString(), 301);
        }
      }
    }
    if ((req.method === "GET" || req.method === "HEAD") && (path === "/box" || path === "/poster" || path === "/box-kit")) return sharePages(path, u, req, env);
    if ((req.method === "GET" || req.method === "HEAD") && /^\/friday(\/\d{4}-\d\d-\d\d)?$/.test(path)) return fridayPage(env, u);
    if (req.method === "GET" && path === "/sitemap.xml") {
      const stat = await env.ASSETS.fetch(req);
      if (stat.status !== 200) return stat;
      try {
        const xml = await stat.text();
        const topicPaths = SEO_ROUTES.filter(r => seoTopic(r) !== null);
        const counts = await Promise.all(topicPaths.map(async r => [r, (await seoItems(env, r)).length] as const));
        const out = dropFromSitemap(xml, new Set(counts.filter(([, n]) => n === 0).map(([r]) => r)));
        return new Response(out, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
      } catch (e) { Sentry.captureException(e); return new Response(await stat.clone().text().catch(() => ""), { status: stat.status, headers: stat.headers }); }
    }
    // One post of the Feed: its own title for the share card, and out of search because an offer comes and goes.
    if (req.method === "GET" && path.startsWith("/feed/")) {
      const page = await env.ASSETS.fetch(new Request(new URL("/", u), req)), key = threadKey(path);
      if (!key || page.status !== 200) return htmlFresh(page);
      try {
        await ensureSchema(env);
        const id = Number(key.slice(5)), row = key.startsWith("talk:") ? null
          : readBranchItemId(id) ? (await branchItemsById(env, [id], AUTO_HIDE_REPORTS))[0] : await env.DB.prepare("SELECT title, place_name, value_label FROM items WHERE id=? AND hidden=0 AND end_at>?").bind(id, now()).first<Row>();
        const title = key.startsWith("talk:") ? askOf(key.slice(5)) : row ? String(row.title) : "This one has ended";
        return htmlFresh(withThreadMeta(page, path, title, row ? `${String(row.value_label || "Free")} at ${String(row.place_name).split(",")[0]}. Checked by Radar4Life.` : "Free and cheap finds across the UK, checked by Radar4Life."));
      } catch (e) { Sentry.captureException(e); return htmlFresh(page); }
    }
    const seo = req.method === "GET" && SEO_ROUTES.includes(path);
    // Kids guide pages and /online are built as <path>/index.html: serve them cleanly without a 307 trailing-slash hop.
    if (req.method === "GET" && (KIDS_ROUTES.includes(path) || path === "/online")) {
      const page = await env.ASSETS.fetch(new Request(new URL(path + "/", u), req));
      if (path === "/online" || page.status !== 200) return htmlFresh(page);
      const city = CITIES.find(c => path === "/kids/" + c.slug) ?? null;
      try {
        if (city) await ensureSchema(env);
        return htmlFresh(withKids(page, city, ukDate(Date.now()), city ? await nearestBranches(env, KID_CHAINS, city.lat, city.lng) : null));
      } catch (e) { Sentry.captureException(e); return htmlFresh(page); }
    }
    // City pages live at /city/index.html; asking for the trailing-slash path avoids a redirect, so /city stays the one address.
    const res = await env.ASSETS.fetch((seo || (req.method === "GET" && FOLDER_PAGES.includes(path))) && path !== "/" ? new Request(new URL(path + "/", u), req) : req);
    if (!seo && req.method === "GET" && PAGE_SEO[path] && res.status === 200) return htmlFresh(withPageMeta(res, path));
    if (!seo || res.status !== 200) return htmlFresh(res);
    try { return htmlFresh(withSeo(res, path, await seoItems(env, path))); } catch (e) { Sentry.captureException(e); return htmlFresh(res); }
}

/** What the business departments may use: our own pages (asked inside, not over the internet), the owner's phone and his list. */
const deptDeps = (env: Env, ctx: ExecutionContext): Deps => ({ jobs: JOBS, marks: () => chainMarks(env), push: (title, body) => pushAdmin(env, title, body, "/office#langkah", "r4l-step"), page: path => pages(new Request("https://radar4life.com" + path), env, ctx) });

const plainHttp = (req: Request) => req.url.startsWith("http://radar4life.com/") && !/https/.test(`${req.headers.get("x-forwarded-proto") ?? ""}${req.headers.get("cf-visitor") ?? ""}`);

const handler = {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Somebody who types the address without https is sent to the locked one (24 Dec 2026: the plain address answered as well).
    // The second half keeps it from ever going round in circles when a visitor is on https already.
    if (plainHttp(req)) return Response.redirect("https" + req.url.slice(4), 301);
    return withCard(await pages(req, env, ctx), new URL(req.url));
  },
  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext) {
    const bad = (e: unknown) => { Sentry.captureException(e); };
    if (event.cron === "7,22,37,52 * * * *") {
      // Fuel prices: every 15 minutes, on its own so a slow fuel API never delays the other sources.
      ctx.waitUntil((async () => {
        await ensureSchema(env);
        await guard(env, "pump", () => syncFuel(env).catch(e => { Sentry.captureException(e); return env.DB.prepare("INSERT INTO source_runs (source,ran_at,fetched,saved,skipped,error) VALUES ('fuel',?,0,0,0,?)").bind(now(), String(e?.message ?? e).slice(0, 200)).run(); }), bad);
        await deptTick(env, deptDeps(env, ctx), bad).catch(bad);
        await officeTick(env).catch(bad);
      })());
      return;
    }
    if (event.cron === "15,45 * * * *") {
      ctx.waitUntil((async () => {
        await ensureSchema(env);
        await guard(env, "mapper", async () => { await fixAreas(env).catch(bad); await runCollectors(env, OSM_ADAPTERS); await syncBranches(env).catch(bad); await backfillOgImages(env, 20).catch(bad); await geographPhotos(env, 10).catch(bad); await commonsPhotos(env, 6).catch(bad); await backfillBrandLogos(env, 4).catch(bad); }, bad);
        await guard(env, "editor", () => edit(env), bad);
        await guard(env, "explorer", () => explore(env), bad);
      })());
      return;
    }
    ctx.waitUntil((async () => {
      await ensureSchema(env);
      await guard(env, "janitor", async () => { await cleanup(env); await expireBusinessPosts(env); await backfillOgImages(env, 30).catch(bad); }, bad);
      await guard(env, "collector", () => runCollectors(env), bad);
      await guard(env, "watch", () => watchSources(env), bad);
      await guard(env, "alerts", () => notifyAll(env), bad);
      const nose = !(await isPaused(env, "sniffer"));
      await guard(env, "checker", async () => { await checkOffers(env, undefined, nose); if (nose) await stamp(env, "sniffer"); }, bad);
      await guard(env, "speaker", () => air(env, dto, (title, body) => pushAdmin(env, title, body, "/office#kirim", `r4l-post-${Math.floor(Date.now() / 1000)}`), c => draw(env, c), c => film(env, c)), bad);
      if (!(await isPaused(env, "speaker"))) await fridayTick(env, dto, (title, body) => pushAdmin(env, title, body, "/office", `r4l-friday-${ukDate(Date.now())}`)).catch(bad);
    })());
  },
};

// Pages (HTML) must be re-checked on every visit: they name the hashed script and style files, so a copy kept for a few
// minutes can send a phone to the previous build right after a deploy. The hashed files themselves stay cached for good.
function htmlFresh(res: Response): Response {
  if (!/text\/html/i.test(res.headers.get("content-type") ?? "")) return res;
  const h = new Headers(res.headers); h.set("cache-control", "no-cache");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

const countFrom = (env: Env, src: string) => env.DB.prepare("INSERT INTO visits_from (day,src,n) VALUES (?,?,1) ON CONFLICT(day,src) DO UPDATE SET n=n+1").bind(new Date().toISOString().slice(0, 10), src).run();

// The embeddable box, its printable poster and the page that hands them out (worker/box.ts).
async function sharePages(path: string, u: URL, req: Request, env: Env): Promise<Response> {
  const city = boxCity(u.searchParams.get("area"));
  if (path === "/poster") return posterPage(city);
  if (path === "/box-kit") return kitPage(city, crypto.randomUUID().replace(/-/g, ""));
  await ensureSchema(env);
  const r = 4, dLng = r / (69 * Math.cos((city.lat * Math.PI) / 180));
  const { live } = await liveItems(env, { minLat: city.lat - r / 69, maxLat: city.lat + r / 69, minLng: city.lng - dLng, maxLng: city.lng + dLng }, undefined, false, "free");
  const items = live.map(x => dto(x, city.lat, city.lng)).filter(i => !i.online && !["toilet", "fuel", "playground"].includes(String(i.category)))
    .map(i => ({ title: String(i.title), category: String(i.category), valueLabel: String(i.valueLabel ?? ""), startAt: Number(i.startAt), endAt: Number(i.endAt), sourceUrl: i.sourceUrl as string | null, website: i.website as string | null, source: String(i.source), miles: i.distanceMiles ?? 0 }));
  // A count per town of how often the box was shown, so we know whether anyone uses it.
  if (!/bot|crawl|spider|headless|preview/i.test(req.headers.get("user-agent") ?? "")) await countFrom(env, `boxview-${city.slug}`).catch(() => { /* counting never breaks the box */ });
  return boxPage(city, pickForBox(items, now()));
}

// Counts only, nothing personal: what each source holds, when it last ran cleanly, and what expires within a week.
export async function sourceHealth(env: Env) {
  const t = now();
  const live = await env.DB.prepare("SELECT source, COUNT(*) n, MAX(checked_at) newest, SUM(end_at < ?) soon FROM items WHERE hidden=0 AND end_at>? GROUP BY source").bind(t + 7 * 86400, t).all<{ source: string; n: number; newest: number; soon: number }>();
  const runs = await env.DB.prepare("SELECT source, MAX(CASE WHEN error IS NULL THEN ran_at END) ok, MAX(ran_at) last FROM source_runs GROUP BY source").all<{ source: string; ok: number | null; last: number }>();
  const byRun = new Map((runs.results ?? []).map(r => [r.source, r]));
  return (live.results ?? []).map(r => ({ source: r.source, live: r.n, expiringIn7Days: r.soon, newestCheckAgoHours: Math.round((t - r.newest) / 360) / 10, lastCleanRunAgoHours: byRun.get(r.source)?.ok ? Math.round((t - byRun.get(r.source)!.ok!) / 360) / 10 : null }));
}
// Tells Sentry when a source has gone quiet (checked at most every 6 hours), so a silent failure is not found by visitors first.
export async function watchSources(env: Env) {
  const t = now();
  const last = await env.DB.prepare("SELECT updated FROM oa_cursor WHERE feed='health_alert'").first<{ updated: number }>();
  if (last && t - last.updated < 6 * 3600) return;
  const limit: Record<string, number> = { osm: 36 * 3600, openactive: 6 * 3600 };
  const quiet = (await sourceHealth(env)).filter(s => limit[s.source] && s.newestCheckAgoHours * 3600 > limit[s.source]);
  const risky = (await sourceHealth(env)).filter(s => s.source === "osm" && s.live > 0 && s.expiringIn7Days / s.live > 0.5);
  if (quiet.length || risky.length) {
    Sentry.captureMessage(`Radar4Life sources need attention: ${[...quiet.map(s => `${s.source} quiet`), ...risky.map(s => `${s.source} mostly expiring in 7 days`)].join(", ")}`, "warning");
    await env.DB.prepare("INSERT OR REPLACE INTO oa_cursor (feed, next, updated) VALUES ('health_alert', ?, ?)").bind("sent", t).run();
  }
}

async function route(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (p === "/api/health" && req.method === "GET") {
        await ensureSchema(env); await env.DB.prepare("SELECT 1").first();
        if (url.searchParams.get("full") !== "1") return json({ ok: true, at: now() });
        return json({ ok: true, at: now(), sources: await sourceHealth(env) });
      }
      if (req.method !== "GET" && req.method !== "HEAD" && !sameOrigin(req, url)) return json({ error: "Not allowed" }, 403);
      await ensureSchema(env);
      const authRes = await handleAuth(req, env, url);
      if (authRes) return authRes;
      if (p === "/api/photo" && req.method === "GET") {
        // A free photo that matches an offer. First the place's own photo from Wikimedia Commons (only when the file name carries the place name), then a Pixabay photo for what the offer is, then any Commons photo. Found once, remembered with its credit.
        const clean = (v: string, n: number) => v.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
        const q = clean(url.searchParams.get("q") ?? "", 40), brand = clean(url.searchParams.get("b") ?? "", 40);
        if (q.length < 3 && brand.length < 3 && !url.searchParams.get("f")) return json({ error: "Not found" }, 404);
        const UA = { "User-Agent": "Radar4Life/1.0 (https://radar4life.com; hello@radar4life.com)" };
        type Pick = { u: string; a: string; l: string; p: string };
        type Found = { ok: boolean; pick: Pick | null; status: number };
        const commons = async (term: string, must?: string[]): Promise<Found> => {
          const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=20&gsrsearch=${encodeURIComponent("filetype:bitmap " + term)}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=420`;
          const r = await fetch(api, { headers: UA });
          if (!r.ok) return { ok: false, pick: null, status: r.status };
          const d = (await r.json()) as { query?: { pages?: Record<string, { title?: string; imageinfo?: { thumburl?: string; descriptionurl?: string; width: number; height: number; mime: string; extmetadata?: Record<string, { value?: string }> }[] }> } };
          let best: Pick | null = null, bestRank = 9;
          for (const pg of Object.values(d.query?.pages ?? {})) {
            const ii = pg.imageinfo?.[0]; if (!ii?.thumburl || ii.mime !== "image/jpeg" || ii.width < ii.height * 1.1 || ii.width < 900) continue;
            if (must) { const t = (pg.title ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " "); if (!must.every(w => t.includes(w)) || /\b(car|cars|motor|motortreff|aerial|luftaufnahme|map|logo|plan)\b/.test(t)) continue; }
            const lic = ii.extmetadata?.LicenseShortName?.value ?? "";
            const rank = /^(CC0|Public domain|PD)/i.test(lic) ? 0 : /^CC BY(-SA)? [234]\.0|^CC BY(-SA)? 4\.0/i.test(lic) ? 1 : 9;
            if (rank >= 9 || rank >= bestRank) continue;
            const artist = (ii.extmetadata?.Artist?.value ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, 60) || "Wikimedia Commons user";
            best = { u: ii.thumburl, a: artist, l: lic, p: ii.descriptionurl ?? "https://commons.wikimedia.org" }; bestRank = rank;
          }
          return { ok: true, pick: best, status: 200 };
        };
        const pixabay = async (term: string): Promise<Found> => {
          // Pixabay (free key): photos are cached by us and served through this Worker, never hotlinked.
          const r = await fetch(`https://pixabay.com/api/?key=${encodeURIComponent(env.PIXABAY_KEY!)}&q=${encodeURIComponent(term)}&image_type=photo&orientation=horizontal&safesearch=true&min_width=640&per_page=5&order=popular`, { headers: UA });
          if (!r.ok) return { ok: false, pick: null, status: r.status };
          const d = (await r.json()) as { hits?: { webformatURL?: string; user?: string; pageURL?: string }[] };
          const h = d.hits?.find((x) => x.webformatURL);
          return { ok: true, pick: h ? { u: h.webformatURL!, a: (h.user ?? "Pixabay user").slice(0, 60), l: "Pixabay Content Licence", p: h.pageURL ?? "https://pixabay.com" } : null, status: 200 };
        };
        const pixabayList = async (term: string): Promise<{ ok: boolean; list: Pick[] }> => {
          // Up to 20 photos for one search, kept together so cards that share a search can show different ones with one lookup.
          const r = await fetch(`https://pixabay.com/api/?key=${encodeURIComponent(env.PIXABAY_KEY!)}&q=${encodeURIComponent(term)}&image_type=photo&orientation=horizontal&safesearch=true&min_width=640&per_page=40&order=popular`, { headers: UA });
          if (!r.ok) return { ok: false, list: [] };
          const d = (await r.json()) as { hits?: { webformatURL?: string; user?: string; pageURL?: string }[] };
          return { ok: true, list: (d.hits ?? []).filter(x => x.webformatURL).map(h => ({ u: h.webformatURL!, a: (h.user ?? "Pixabay user").slice(0, 60), l: "Pixabay Content Licence", p: h.pageURL ?? "https://pixabay.com" })) };
        };
        const byTerm = async (): Promise<Found> => {
          if (env.PIXABAY_KEY && q) { try { const f = await pixabay(q); if (f.pick) return f; } catch { /* fall back to Commons */ } }
          return q ? commons(q) : { ok: true, pick: null, status: 200 };
        };
        const byBrand = async (): Promise<Found> => commons(brand, brand.split(" ").filter(w => w.length > 1));
        if (url.searchParams.get("debug") === "1") return json({ pixabayKeySeen: !!env.PIXABAY_KEY, brand: brand ? await byBrand() : null, term: await byTerm() });
        const cached = async (key: string, finder: () => Promise<Found>): Promise<Pick | null> => {
          let row = await env.DB.prepare("SELECT src,at FROM photo_cache WHERE q=?").bind(key).first<{ src: string; at: number }>();
          if (!row || (!row.src && now() - row.at > 86400 * 3)) {
            let got: Found = { ok: false, pick: null, status: 0 };
            try { got = await finder(); } catch { /* a source can be down; the card then keeps its stock photo */ }
            const src = got.pick ? JSON.stringify(got.pick) : "";
            if (got.ok) await env.DB.prepare("INSERT OR REPLACE INTO photo_cache (q,src,at) VALUES (?,?,?)").bind(key, src, now()).run();
            row = { src, at: now() };
          }
          return row.src ? (JSON.parse(row.src) as Pick) : null;
        };
        const cachedList = async (key: string, term: string): Promise<Pick[]> => {
          let row = await env.DB.prepare("SELECT src,at FROM photo_cache WHERE q=?").bind(key).first<{ src: string; at: number }>();
          if (!row || (row.src === "[]" && now() - row.at > 86400 * 3)) {
            let got: { ok: boolean; list: Pick[] } = { ok: false, list: [] };
            try { got = await pixabayList(term); } catch { /* the card keeps its stock photo */ }
            if (got.ok) await env.DB.prepare("INSERT OR REPLACE INTO photo_cache (q,src,at) VALUES (?,?,?)").bind(key, JSON.stringify(got.list), now()).run();
            row = { src: JSON.stringify(got.list), at: now() };
          }
          try { return JSON.parse(row.src) as Pick[]; } catch { return []; }
        };
        const n = Math.max(0, parseInt(url.searchParams.get("n") ?? "0", 10) || 0);
        // A named Commons file for a shop front: asked of Commons by its exact title, kept only when its licence is free to reuse.
        const file = (url.searchParams.get("f") ?? "").replace(/[^\w ,.'&()^-]/g, "").slice(0, 140);
        const byFile = async (): Promise<Found> => {
          const r = await fetch(`https://commons.wikimedia.org/w/api.php?action=query&format=json&titles=${encodeURIComponent("File:" + file)}&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=420`, { headers: UA });
          if (!r.ok) return { ok: false, pick: null, status: r.status };
          const d = (await r.json()) as { query?: { pages?: Record<string, { imageinfo?: { thumburl?: string; descriptionurl?: string; mime: string; extmetadata?: Record<string, { value?: string }> }[] }> } };
          const ii = Object.values(d.query?.pages ?? {})[0]?.imageinfo?.[0];
          const lic = ii?.extmetadata?.LicenseShortName?.value ?? "";
          if (!ii?.thumburl || ii.mime !== "image/jpeg" || !/^(CC0|Public domain|PD|CC BY)/i.test(lic)) return { ok: true, pick: null, status: 200 };
          const artist = (ii.extmetadata?.Artist?.value ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, 60) || "Wikimedia Commons user";
          return { ok: true, pick: { u: ii.thumburl, a: artist, l: lic, p: ii.descriptionurl ?? "https://commons.wikimedia.org" }, status: 200 };
        };
        let pick: Pick | null = file.length >= 5 ? await cached("f:" + file, byFile) : null;
        if (!pick && brand.length >= 3) pick = await cached("b:" + brand, byBrand);
        if (!pick && q && env.PIXABAY_KEY) { const list = await cachedList("pxl2:" + q, q); if (list.length) pick = list[n % list.length]; }
        if (!pick && q) pick = await cached(q, async () => (q ? commons(q) : { ok: true, pick: null, status: 200 }));
        if (!pick) return json({ error: "Not found" }, 404);
        if (url.searchParams.get("meta") === "1") return json({ by: pick.a, license: pick.l, page: pick.p });
        const img = await fetch(pick.u.replace(/_640\.(jpg|jpeg)$/i, "_340.$1"), { headers: UA }); // Pixabay documents _340 as a smaller size of the same photo
        if (!img.ok || !(img.headers.get("content-type") ?? "").startsWith("image/")) return json({ error: "Not found" }, 404);
        return new Response(img.body, { headers: { "content-type": img.headers.get("content-type")!, "cache-control": "public, max-age=2592000" } });
      }
      if (p === "/api/video" && req.method === "GET" && env.PIXABAY_VIDEO_KEY) {
        // A short free Pixabay clip for a banner, found once, remembered, and served through this Worker (never hotlinked).
        const q = (url.searchParams.get("q") ?? "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
        if (q.length < 3) return json({ error: "Not found" }, 404);
        const hd = url.searchParams.get("hd") === "1", vn = Math.min(4, Math.max(0, parseInt(url.searchParams.get("n") ?? "0") || 0));
        const key = hd ? `hd:${q}:${vn}` : "v2:" + q;
        let row = await env.DB.prepare("SELECT src,at FROM photo_cache WHERE q=?").bind(key).first<{ src: string; at: number }>();
        if (!row || (!row.src && now() - row.at > 86400 * 3)) {
          let src = "", ok = false;
          try {
            const r = await fetch(`https://pixabay.com/api/videos/?key=${encodeURIComponent(env.PIXABAY_VIDEO_KEY)}&q=${encodeURIComponent(q)}&safesearch=true&per_page=10&order=popular`);
            if (r.ok) {
              ok = true;
              const d = (await r.json()) as { hits?: { user?: string; pageURL?: string; duration?: number; videos?: Record<string, { url?: string; size?: number }> }[] };
              if (hd) {
                const hh = (d.hits ?? []).filter(x => (x.duration ?? 0) <= 30 && (x.videos?.large?.url || x.videos?.medium?.url))[vn];
                if (hh) { const v = hh.videos!.medium?.url ? hh.videos!.medium : hh.videos!.large; src = JSON.stringify({ u: v!.url!, a: (hh.user ?? "Pixabay user").slice(0, 60), l: "Pixabay Content Licence", p: hh.pageURL ?? "https://pixabay.com" }); }
              }
              const h = hd ? undefined : d.hits?.find(x => x.videos?.tiny?.url && (x.duration ?? 0) <= 40 && (x.videos.tiny.size ?? 9e9) <= 3_000_000);
              if (h) src = JSON.stringify({ u: h.videos!.tiny!.url!, a: (h.user ?? "Pixabay user").slice(0, 60), l: "Pixabay Content Licence", p: h.pageURL ?? "https://pixabay.com" });
            }
          } catch { /* the banner keeps its photo */ }
          if (ok) await env.DB.prepare("INSERT OR REPLACE INTO photo_cache (q,src,at) VALUES (?,?,?)").bind(key, src, now()).run();
          row = { src, at: now() };
        }
        if (!row.src) return json({ error: "Not found" }, 404);
        const pick = JSON.parse(row.src) as { u: string; a: string; l: string; p: string };
        if (url.searchParams.get("debug") === "1") return json(pick);
        const range = req.headers.get("range");
        const v = await fetch(pick.u, { headers: range ? { range } : {} });
        if (!v.ok && v.status !== 206) return json({ error: "Not found" }, 404);
        const h = new Headers({ "content-type": "video/mp4", "cache-control": "public, max-age=2592000", "accept-ranges": "bytes" });
        for (const k of ["content-length", "content-range"]) { const x = v.headers.get(k); if (x) h.set(k, x); }
        return new Response(v.body, { status: v.status, headers: h });
      }
      if ((p === "/api/hit" || p === "/api/out") && req.method === "POST") {
        // Counts only: one number per day per page (or per offer source). No cookie, no IP address, no device code.
        if (/bot|crawl|spider|headless|preview/i.test(req.headers.get("user-agent") ?? "")) return json({ ok: true });
        const b = (await readJson(req)) as Row;
        const day = new Date().toISOString().slice(0, 10);
        if (p === "/api/hit") {
          const raw = (String(b.path ?? "").slice(0, 60).replace(/\/+$/, "") || "/").replace(/^\/feed\/.*/, "/feed");
          const known = ["/", "/learn", "/radar", "/explore", "/best", "/map", "/ideas", "/online", "/saved", "/alerts", "/me", "/submit", "/privacy", "/terms", "/venues", "/about", "/contact", "/how-we-are-paid", "/newsletter", "/insights", "/fuel", "/january", "/sales", "/money", "/free-day", "/feed", "/season", "/how-it-works", "/savings", "/free-help", "/game", "/social-tariffs", "/post", ...SEO_ROUTES, ...KIDS_ROUTES];
          await env.DB.prepare("INSERT INTO hits (day,path,n) VALUES (?,?,1) ON CONFLICT(day,path) DO UPDATE SET n=n+1").bind(day, known.includes(raw) ? raw : "other").run();
          // Which poster, box or post brought the visit (?s=qr-brighton). A daily total only.
          const from = String(b.s ?? "");
          if (/^(qr|box|post|email|partner|social)-[a-z-]{1,24}$/.test(from)) await countFrom(env, from);
        } else {
          const src = /^[a-z0-9_-]{1,30}$/.test(String(b.source ?? "")) ? String(b.source) : "other";
          await env.DB.prepare("INSERT INTO outs (day,source,n) VALUES (?,?,1) ON CONFLICT(day,source) DO UPDATE SET n=n+1").bind(day, src).run();
        }
        return json({ ok: true });
      }
      if (p === "/api/newsletter" && req.method === "POST") {
        const b = (await readJson(req)) as Row;
        if (b.website) return json({ ok: true }); // honeypot
        const email = String(b.email ?? "").trim().toLowerCase();
        if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email) || email.length > 254) return json({ error: "Please check your email address" }, 400);
        if (b.consent !== true) return json({ error: "Please tick the box so we know you want the weekly email" }, 400);
        const ipHash = await sha(`${req.headers.get("cf-connecting-ip") ?? "?"}|r4l`);
        const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM subscribers WHERE ip_hash=? AND created_at>?").bind(ipHash, now() - 86400).first<{ n: number }>();
        if ((recent?.n ?? 0) >= 5) return json({ error: "Thanks! Please try again tomorrow." }, 429);
        await env.DB.prepare("INSERT OR IGNORE INTO subscribers (email,area,created_at,ip_hash,consent) VALUES (?,?,?,?,?)")
          .bind(email, (b.list === "family" || b.list === "weekly") && (b.area === "uk" || CITIES.some(c => c.slug === b.area)) ? String(b.area) : "brighton", now(), ipHash, b.list === "family" ? "weekly-family-v1" : "weekly-free-things-v1").run();
        // Also hand the address to our email service (beehiiv), which sends the confirmation email (double opt-in). Only when the key is set; a failure never blocks the sign-up.
        if (env.BEEHIIV_API_KEY) ctx.waitUntil(fetch("https://api.beehiiv.com/v2/publications/pub_0b520a78-d6ef-4f67-afe7-da90e4684714/subscriptions", {
          method: "POST",
          headers: { authorization: `Bearer ${env.BEEHIIV_API_KEY}`, "content-type": "application/json" },
          body: JSON.stringify({ email, reactivate_existing: false, send_welcome_email: true, utm_source: "radar4life.com", utm_medium: "site-form" }),
        }).then(async r => { console.log("beehiiv", r.status, r.ok ? "" : (await r.text()).slice(0, 300)); }).catch(e => console.warn("beehiiv failed", String(e))));
        return json({ ok: true });
      }
      if (p === "/api/newsletter/leave" && req.method === "POST") {
        const b = (await readJson(req)) as Row;
        const email = String(b.email ?? "").trim().toLowerCase().slice(0, 254);
        if (email) await env.DB.prepare("DELETE FROM subscribers WHERE email=?").bind(email).run();
        return json({ ok: true });
      }
      if (p === "/api/insights" && req.method === "GET") {
        // Aggregate counts only, around Brighton. No personal data. Cached 10 minutes.
        const t = now(), lat = 50.8225, lng = -0.1372, r = 10;
        const dLat = r / 69, dLng = r / (69 * Math.cos((lat * Math.PI) / 180));
        const base = `FROM items i WHERE hidden=0 AND online=0 AND end_at>? AND start_at<=? AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ? AND (SELECT COUNT(*) FROM reports r WHERE r.item_id=i.id)<?`;
        const args = [t, t, lat - dLat, lat + dLat, lng - dLng, lng + dLng, AUTO_HIDE_REPORTS];
        const [byCat, bySrc, soon] = await Promise.all([
          env.DB.prepare(`SELECT category AS k, COUNT(*) AS n ${base} GROUP BY category ORDER BY n DESC`).bind(...args).all<{ k: string; n: number }>(),
          env.DB.prepare(`SELECT source AS k, COUNT(*) AS n ${base} GROUP BY source ORDER BY n DESC`).bind(...args).all<{ k: string; n: number }>(),
          env.DB.prepare(`SELECT COUNT(*) AS n FROM items WHERE hidden=0 AND online=0 AND type='events' AND start_at>? AND start_at<=? AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?`).bind(t, t + 7 * 86400, lat - dLat, lat + dLat, lng - dLng, lng + dLng).first<{ n: number }>(),
        ]);
        const total = byCat.results.reduce((a, x) => a + x.n, 0);
        return new Response(JSON.stringify({ area: "Brighton and Hove, 10 miles", asOf: t, total, byCategory: byCat.results, bySource: bySrc.results, eventsNext7Days: soon?.n ?? 0 }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=600" } });
      }
      if (p === "/api/fuel" && req.method === "GET") return fuelApi(env, url);
      if (p === "/api/outdoors" && req.method === "GET") return outdoorPlaces(req, env, ctx, url);
      if (p === "/api/sky" && req.method === "GET") return skyFor(env, url);
      if (p === "/api/kids-near" && req.method === "GET") {
        const la = Math.round(Number(url.searchParams.get("lat")) * 100) / 100, ln = Math.round(Number(url.searchParams.get("lng")) * 100) / 100;
        if (!(la > 49.8 && la < 60.95 && ln > -8.7 && ln < 1.85)) return new Response(JSON.stringify({ known: [], near: {} }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
        return new Response(JSON.stringify(await nearestBranches(env, KID_CHAINS, la, ln)), { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" } });
      }
      if (p === "/api/kids" && req.method === "GET") return kidPlaces(req, env, ctx, url);
      if (p === "/api/sport" && req.method === "GET") return sportTile(env, url);
      if (p === "/api/office" && req.method === "GET") {
        // Public numbers for everyone; private counts only with a valid admin token.
        const admin = req.headers.has("authorization") && (await isAdmin(req, env));
        return new Response(JSON.stringify({ ...(await officeFeed(env, admin)), ...(admin ? { air: await onAir(env) } : {}) }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
      }
      if (p === "/api/stats" && req.method === "GET") {
        // Public counts for the Explore page. Same "live" rules as the radar, and a session repeated through the day counts once; cached for a minute so busy days stay cheap.
        const t = now();
        const rows = (await env.DB.prepare(
          `SELECT category, source, type, online, COUNT(DISTINCT title||'|'||place_name||'|'||source) AS n FROM items i WHERE hidden=0 AND end_at>? AND start_at<=? AND (SELECT COUNT(*) FROM reports r WHERE r.item_id=i.id)<? GROUP BY category, source, type, online`
        ).bind(t, t, AUTO_HIDE_REPORTS).all<{ category: string; source: string; type: string; online: number; n: number }>()).results;
        const byCategory: Record<string, { local: number; online: number }> = {};
        const byCategory6: Record<string, { local: number; online: number }> = {};
        let total = 0, online = 0;
        for (const r of rows) {
          const side = r.online ? "online" : "local";
          (byCategory[r.category] ??= { local: 0, online: 0 })[side] += r.n;
          const c6 = cat6Of({ category: r.category, source: r.source, type: r.type, online: r.online });
          (byCategory6[c6] ??= { local: 0, online: 0 })[side] += r.n;
          total += r.n;
          if (r.online) online += r.n;
        }
        // Proof numbers for the home page: how many separate sources feed the radar, and how fresh the newest check is.
        const meta = await env.DB.prepare("SELECT COUNT(DISTINCT source) AS sources, COUNT(DISTINCT place_name) AS places, MAX(checked_at) AS last FROM items WHERE hidden=0 AND end_at>? AND start_at<=?").bind(t, t).first<{ sources: number; places: number; last: number | null }>();
        const forecourts = await env.DB.prepare("SELECT COUNT(*) AS n FROM fuel_station WHERE closed=0 AND e10 IS NOT NULL").first<{ n: number }>().catch(() => null);
        return new Response(JSON.stringify({ total, online, local: total - online, byCategory, byCategory6, sources: meta?.sources ?? 0, places: meta?.places ?? 0, lastChecked: meta?.last ?? null, forecourts: forecourts?.n ?? 0 }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=60" } });
      }
      if (p === "/api/items" && req.method === "GET") {
        const lat = parseFloat(url.searchParams.get("lat") ?? ""), lng = parseFloat(url.searchParams.get("lng") ?? "");
        const radius = parseFloat(url.searchParams.get("radius") ?? "10");
        const ids = (url.searchParams.get("ids") ?? "").split(",").map(Number).filter(Boolean);
        const hasLoc = Number.isFinite(lat) && Number.isFinite(lng);
        const r = Math.min(Math.max(radius || 10, 0.5), 60);
        const box = hasLoc ? { minLat: lat - r / 69, maxLat: lat + r / 69, minLng: lng - r / (69 * Math.max(Math.cos((lat * Math.PI) / 180), 0.2)), maxLng: lng + r / (69 * Math.max(Math.cos((lat * Math.PI) / 180), 0.2)) } : undefined;
        if (url.searchParams.get("online") === "1") {
          const { live, score } = await liveItems(env, undefined, undefined, true);
          return json({ items: live.map(x => dto(x, undefined, undefined, score)) });
        }
        if (url.searchParams.has("ids") && !ids.length) return json({ items: [] }); // "ids=0": nothing saved, not "everything nearby"
        const type = url.searchParams.get("type") ?? "", cats = (url.searchParams.get("cats") ?? "").split(",").filter(c => CATS.includes(c)).slice(0, 8);
        const { live, score } = await liveItems(env, box, ids, false, TYPES.includes(type) ? type : "", cats);
        let out = live.map(x => dto(x, hasLoc ? lat : undefined, hasLoc ? lng : undefined, score));
        if (!ids.length && hasLoc) out = out.filter(i => (i.distanceMiles ?? 0) <= r);
        // The same session repeated through the day (a swim every hour) is one card: keep the soonest slot and count the rest.
        if (!ids.length) {
          const seen = new Map<string, (typeof out)[number] & { more?: number }>();
          for (const i of out.sort((a, b) => a.endAt - b.endAt)) {
            const k = `${i.title}|${i.placeName}|${i.source}`, f = seen.get(k);
            if (f) f.more = (f.more ?? 0) + 1; else seen.set(k, i);
          }
          out = [...seen.values()];
        }
        // Book swap boxes are real but numerous: they sink below offers with a time limit instead of filling the top of the list.
        const shelf = (i: { title: string; placeName: string }) => /book ?(swap|exchange|share)|little (free )?library|telephone box|phone box|book box/i.test(`${i.title} ${i.placeName}`) ? 1 : 0;
        out.sort((a, b) => shelf(a) - shelf(b) || (a.distanceMiles ?? 0) - (b.distanceMiles ?? 0) || a.endAt - b.endAt);
        return json({ items: out });
      }
      if (p === "/api/submit" && req.method === "POST") {
        const b = (await readJson(req)) as Row;
        if (b.website) return json({ ok: true }); // honeypot: bots fill hidden fields, pretend success
        if (!TYPES.includes(b.type) || !CATS.includes(b.category)) return json({ error: "Pick a type and category" }, 400);
        const online = !!b.online;
        const title = String(b.title ?? "").trim(), place = String(b.placeName ?? "").trim(), pc = online ? "-" : String(b.postcode ?? "").trim();
        if (title.length < 5 || title.length > 140) return json({ error: "Title needs 5 to 140 characters" }, 400);
        if (!place || place.length > 100) return json({ error: "Place name needed" }, 400);
        if (!(online ? ONLINE_DURATIONS : DURATIONS).includes(Number(b.durationSec))) return json({ error: "Pick how long it lasts" }, 400);
        const link = b.sourceUrl ? String(b.sourceUrl).trim() : "";
        if (link && !/^https:\/\/[^\s]{3,280}$/.test(link)) return json({ error: "Link must start with https://" }, 400);
        if (online && !link) return json({ error: "Online offers need a link to the offer" }, 400);
        const contact = b.contact ? String(b.contact).trim().slice(0, 120) : "";
        const device = String(b.deviceId ?? "").slice(0, 64);
        if (!device) return json({ error: "Bad request" }, 400);
        const ipHash = await sha(`${req.headers.get("cf-connecting-ip") ?? "?"}|r4l`);
        const since = now() - 86400;
        const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM submissions WHERE created_at>? AND (device_id=? OR ip_hash=?)").bind(since, device, ipHash).first<{ n: number }>();
        if ((recent?.n ?? 0) >= MAX_SUBMISSIONS_PER_DAY) return json({ error: "Thanks! You have sent a lot today. Please try again tomorrow." }, 429);
        if (!online) { try { await geocode(env, pc); } catch { return json({ error: "We could not find that postcode" }, 400); } }
        const who = await currentUser(req, env);
        let logo: string | null = null;
        if (b.logo) {
          if (!b.logoOk) return json({ error: "Tick the box to confirm you may use this logo" }, 400);
          if (!checkLogo(b.logo)) return json({ error: "That logo could not be read. Try a different image." }, 400);
          logo = String(b.logo);
        }
        const res = await env.DB.prepare(
          `INSERT INTO submissions (type,category,title,place_name,postcode,value_label,duration_sec,source_url,contact,device_id,ip_hash,status,created_at,online,user_id,logo) VALUES (?,?,?,?,?,?,?,?,?,?,?,'pending',?,?,?,?)`
        ).bind(b.type, b.category, title, place.slice(0, 100), pc.toUpperCase(), String(b.valueLabel ?? "").trim().slice(0, 30), Number(b.durationSec), link || null, contact || null, device, ipHash, now(), online ? 1 : 0, who?.id ?? null, logo).run();
        // Trusted members (three approved offers) go live straight away, unless a logo came with it: a logo always gets a person's look first.
        if (who && !logo && (await isTrusted(env, who.id))) {
          const sub = await env.DB.prepare("SELECT * FROM submissions WHERE id=?").bind(res.meta.last_row_id).first<Row>();
          if (sub) { await publishSubmission(env, sub); return json({ ok: true, live: true }); }
        }
        return json({ ok: true });
      }
      if (p.startsWith("/api/img/") && req.method === "GET") return serveImage(req, env, ctx, p.slice(9));
      if (p.startsWith("/api/card/") && req.method === "GET") return serveCard(req, env, ctx, p.slice(10));
      if (p.startsWith("/api/brand/") && req.method === "GET") return serveBrand(req, env, ctx, p.slice(11));
      if (p.startsWith("/api/logo/") && req.method === "GET") {
        const id = Number(p.slice(10));
        const row = Number.isInteger(id) ? await env.DB.prepare("SELECT mime,data FROM venue_logos WHERE id=?").bind(id).first<{ mime: string; data: string }>() : null;
        if (!row) return new Response("Not found", { status: 404 });
        const bin = Uint8Array.from(atob(row.data), c => c.charCodeAt(0));
        return new Response(bin, { headers: { "content-type": row.mime, "cache-control": "public, max-age=31536000, immutable", "content-security-policy": "default-src 'none'; sandbox" } });
      }
      if (p === "/api/push/key" && req.method === "GET") {
        return json({ enabled: pushReady(env), key: pushReady(env) ? env.VAPID_PUBLIC : null });
      }
      if (p === "/api/push/subscribe" && req.method === "POST") {
        if (!pushReady(env)) return json({ error: "Alerts are not switched on yet" }, 503);
        const b = (await readJson(req)) as Row;
        const sub = b.subscription ?? {};
        const lat = Number(b.lat), lng = Number(b.lng), radius = Math.min(Math.max(Number(b.radius) || 10, 1), 30);
        const cats = (Array.isArray(b.cats) ? b.cats : []).filter((c: unknown) => typeof c === "string" && CATS.includes(c));
        const ep = String(sub.endpoint ?? "");
        if (!/^https:\/\/[^\s]{10,600}$/.test(ep) || !sub.keys?.p256dh || !sub.keys?.auth) return json({ error: "Bad subscription" }, 400);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 49 || lat > 62 || lng < -9 || lng > 3) return json({ error: "Choose a UK location first" }, 400);
        const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM push_subs").first<{ n: number }>();
        if ((count?.n ?? 0) > 50000) return json({ error: "Alerts are full right now" }, 503);
        await env.DB.prepare(
          `INSERT INTO push_subs (endpoint,p256dh,auth,lat,lng,radius,cats,last_sent_at,created_at) VALUES (?,?,?,?,?,?,?,0,?)
           ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh, auth=excluded.auth, lat=excluded.lat, lng=excluded.lng, radius=excluded.radius, cats=excluded.cats`
        ).bind(ep, String(sub.keys.p256dh).slice(0, 200), String(sub.keys.auth).slice(0, 100), lat, lng, radius, cats.join(","), now()).run();
        return json({ ok: true });
      }
      if (p === "/api/push/unsubscribe" && req.method === "POST") {
        const b = (await readJson(req)) as { endpoint?: string };
        if (b.endpoint) await env.DB.prepare("DELETE FROM push_subs WHERE endpoint=?").bind(String(b.endpoint)).run();
        return json({ ok: true });
      }
      if (p === "/api/ideas" && req.method === "GET") {
        // Public ideas board: anonymous, no accounts. Newest or most voted first; reported ideas stay hidden.
        const d = (url.searchParams.get("d") ?? "").slice(0, 64), top = url.searchParams.get("sort") !== "new";
        const { results } = await env.DB.prepare(`SELECT i.id, i.title, i.body, i.nick, i.created_at AS at, (SELECT COUNT(*) FROM idea_votes v WHERE v.idea_id=i.id) AS votes, (SELECT COUNT(*) FROM idea_votes v WHERE v.idea_id=i.id AND v.device_id=?) AS mine FROM ideas i WHERE i.hidden=0 ORDER BY ${top ? "votes DESC, i.created_at DESC" : "i.created_at DESC"} LIMIT 80`).bind(d).all();
        return json({ ideas: results });
      }
      if (p === "/api/ideas" && req.method === "POST") {
        const b = (await readJson(req)) as { title?: string; body?: string; nick?: string; deviceId?: string };
        const title = String(b.title ?? "").replace(/\s+/g, " ").trim(), body = String(b.body ?? "").replace(/[ \t]+/g, " ").trim(), nick = String(b.nick ?? "").replace(/\s+/g, " ").trim().slice(0, 20);
        if (!b.deviceId || b.deviceId.length > 64) return json({ error: "Bad request" }, 400);
        if (title.length < 6 || title.length > 90) return json({ error: "Give your idea a short title (6 to 90 characters)." }, 400);
        if (body.length > 500) return json({ error: "Keep the details under 500 characters." }, 400);
        if (/https?:|www\.|\w\.(com|co\.uk|net|org|io)\b|@\w|\+?\d[\d ]{8,}\d/i.test(`${title} ${body} ${nick}`)) return json({ error: "No links, emails or phone numbers, please." }, 400);
        if (/\b(fuck|shit|cunt|bastard|bitch|wank|nigg|paki|slut|whore|retard)/i.test(`${title} ${body} ${nick}`)) return json({ error: "Please keep it friendly." }, 400);
        const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM ideas WHERE device_id=? AND created_at>?").bind(b.deviceId, now() - 86400).first<{ n: number }>();
        if ((recent?.n ?? 0) >= 3) return json({ error: "That is 3 ideas today. Come back tomorrow." }, 429);
        const r = await env.DB.prepare("INSERT INTO ideas (title,body,nick,device_id,created_at) VALUES (?,?,?,?,?)").bind(title, body, nick, b.deviceId, now()).run();
        return json({ ok: true, id: r.meta.last_row_id });
      }
      if ((p === "/api/ideas/vote" || p === "/api/ideas/report") && req.method === "POST") {
        const b = (await readJson(req)) as { id?: number; deviceId?: string };
        if (!b.id || !b.deviceId || b.deviceId.length > 64) return json({ error: "Bad request" }, 400);
        if (p.endsWith("report")) {
          await env.DB.prepare("INSERT OR IGNORE INTO idea_reports (idea_id,device_id) VALUES (?,?)").bind(b.id, b.deviceId).run();
          await env.DB.prepare("UPDATE ideas SET hidden=1 WHERE id=? AND (SELECT COUNT(*) FROM idea_reports WHERE idea_id=?)>=3").bind(b.id, b.id).run();
          return json({ ok: true });
        }
        const had = await env.DB.prepare("SELECT 1 AS x FROM idea_votes WHERE idea_id=? AND device_id=?").bind(b.id, b.deviceId).first();
        if (had) await env.DB.prepare("DELETE FROM idea_votes WHERE idea_id=? AND device_id=?").bind(b.id, b.deviceId).run();
        else await env.DB.prepare("INSERT OR IGNORE INTO idea_votes (idea_id,device_id) VALUES (?,?)").bind(b.id, b.deviceId).run();
        const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM idea_votes WHERE idea_id=?").bind(b.id).first<{ n: number }>();
        return json({ ok: true, votes: n?.n ?? 0, mine: had ? 0 : 1 });
      }
      // What our machines published by themselves, so that anybody (Muse does it daily) can compare it with the shop's own page.
      if (p === "/api/fresh" && req.method === "GET") return json({ offers: await fresh(env) });
      if (p === "/api/report" && req.method === "POST") {
        const b = (await readJson(req)) as { itemId?: number; deviceId?: string };
        if (!b.itemId || !b.deviceId || b.deviceId.length > 64) return json({ error: "Bad request" }, 400);
        await env.DB.prepare("INSERT OR IGNORE INTO reports (item_id,device_id,created_at) VALUES (?,?,?)").bind(b.itemId, b.deviceId, now()).run();
        return json({ ok: true });
      }
      if (p === "/api/heat" && req.method === "POST") {
        // Hot / Cold vote on an offer. One vote per random id kept on the visitor's phone; tapping the same side again takes it back. No account, cookie or IP.
        const b = (await readJson(req)) as { itemId?: number; v?: number; deviceId?: string };
        if (!b.itemId || !b.deviceId || b.deviceId.length > 64 || (b.v !== 1 && b.v !== -1)) return json({ error: "Bad request" }, 400);
        const had = await env.DB.prepare("SELECT v FROM heat WHERE item_id=? AND device_id=?").bind(b.itemId, b.deviceId).first<{ v: number }>();
        if (had?.v === b.v) await env.DB.prepare("DELETE FROM heat WHERE item_id=? AND device_id=?").bind(b.itemId, b.deviceId).run();
        else await env.DB.prepare("INSERT INTO heat (item_id,device_id,v,at) VALUES (?,?,?,?) ON CONFLICT(item_id,device_id) DO UPDATE SET v=excluded.v, at=excluded.at").bind(b.itemId, b.deviceId, b.v, now()).run();
        const c = await env.DB.prepare("SELECT SUM(v=1) AS hot, SUM(v=-1) AS cold FROM heat WHERE item_id=?").bind(b.itemId).first<{ hot: number | null; cold: number | null }>();
        return json({ ok: true, hot: c?.hot ?? 0, cold: c?.cold ?? 0, mine: had?.v === b.v ? 0 : b.v });
      }
      if (p === "/api/confirm" && req.method === "POST") {
        const b = (await readJson(req)) as { itemId?: number; deviceId?: string };
        if (!b.itemId || !b.deviceId || b.deviceId.length > 64) return json({ error: "Bad request" }, 400);
        await env.DB.prepare("INSERT OR IGNORE INTO confirms (item_id,device_id,created_at) VALUES (?,?,?)").bind(b.itemId, b.deviceId, now()).run();
        const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM confirms WHERE item_id=?").bind(b.itemId).first<{ n: number }>();
        return json({ ok: true, confirmed: n?.n ?? 0 });
      }
      if (p === "/api/miss" && req.method === "POST") {
        // Anonymous counter of searches that found nothing. No IP, no device id. Anything that looks personal is dropped.
        const b = (await readJson(req)) as { q?: string };
        const q = String(b.q ?? "").toLowerCase().replace(/\s+/g, " ").trim().slice(0, 50);
        if (q.length < 3 || /[@\/:]|\d{4,}|https?|www\./.test(q) || !/^[\p{L}\p{N} £$&'+.,-]+$/u.test(q)) return json({ ok: true });
        const day = new Date().toISOString().slice(0, 10);
        const rows = await env.DB.prepare("SELECT COUNT(*) AS n FROM misses WHERE day=?").bind(day).first<{ n: number }>();
        if ((rows?.n ?? 0) < 400) await env.DB.prepare("INSERT INTO misses (day,q,n) VALUES (?,?,1) ON CONFLICT(day,q) DO UPDATE SET n=n+1").bind(day, q).run();
        return json({ ok: true });
      }
      if (p === "/api/travel" && req.method === "GET") {
        // Real walking and driving times from the free FOSSGIS routing server (OpenStreetMap roads). The server allows one request
        // per second, so one call covers up to 40 places, answers are cached for a day, and a call that comes too soon gets no times
        // (the app then shows distance only). Destinations come from our own table by id, so this cannot be used as an open proxy.
        const lat = parseFloat(url.searchParams.get("lat") ?? ""), lng = parseFloat(url.searchParams.get("lng") ?? "");
        const ids = [...new Set((url.searchParams.get("ids") ?? "").split(",").map(Number).filter(n => Number.isInteger(n) && n > 0))].slice(0, 40);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || !ids.length) return json({ times: {} });
        const olat = Math.round(lat * 1000) / 1000, olng = Math.round(lng * 1000) / 1000; // about 100 m: same answer for people standing close together
        const cacheKey = new Request(`https://travel.cache/${olat},${olng}/${ids.sort((a, b) => a - b).join(",")}`);
        const hit = await caches.default.match(cacheKey);
        if (hit) return new Response(hit.body, { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" } });
        const rows = (await env.DB.prepare(`SELECT id,lat,lng FROM items WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all<{ id: number; lat: number; lng: number }>()).results ?? [];
        const times: Record<string, { m: "walk" | "drive"; min: number }> = {};
        const miles = (r: { lat: number; lng: number }) => Math.hypot((r.lat - olat) * 69, (r.lng - olng) * 69 * Math.cos((olat * Math.PI) / 180));
        let failed = false;
        for (const [profile, mode, group] of [["routed-foot", "walk", rows.filter(r => miles(r) <= 2)], ["routed-car", "drive", rows.filter(r => miles(r) > 2)]] as const) {
          if (!group.length) continue;
          if (Date.now() - lastRouteCall < 1100) { failed = true; continue; }
          lastRouteCall = Date.now();
          try {
            const coords = [`${olng},${olat}`, ...group.map(g => `${g.lng},${g.lat}`)].join(";");
            const r = await fetch(`https://routing.openstreetmap.de/${profile}/table/v1/driving/${coords}?sources=0&annotations=duration`,
              { headers: { "user-agent": "Radar4Life/1.0 (hello@radar4life.com)" }, signal: AbortSignal.timeout(6000) });
            if (!r.ok) { failed = true; continue; }
            const d = (await r.json()) as { durations?: (number | null)[][] };
            const row = d.durations?.[0];
            if (!row) { failed = true; continue; }
            group.forEach((g, i) => { const sec = row[i + 1]; if (typeof sec === "number" && sec >= 0) times[g.id] = { m: mode, min: Math.max(1, Math.round(sec / 60)) }; });
          } catch { failed = true; }
        }
        const res = json({ times });
        if (!failed && Object.keys(times).length) { const c = new Response(JSON.stringify({ times }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=86400" } }); await caches.default.put(cacheKey, c); }
        return res;
      }
      if (p === "/api/place" && req.method === "GET") {
        const q = (url.searchParams.get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
        const place = q.length >= 2 ? await findPlace(q) : null;
        return new Response(JSON.stringify({ place }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=86400" } });
      }
      if (p === "/api/feed" && req.method === "GET") return getFeed(req, env, ctx);
      if (p === "/api/feed/sessions" && req.method === "GET") return getFeedSessions(req, env);
      if (p === "/api/feed/vote" && req.method === "POST") return voteFeed(req, env);
      if (p === "/api/feed/comments" && req.method === "GET") return listFeedComments(req, env);
      if (p === "/api/feed/comments" && req.method === "POST") return postFeedComment(req, env, ctx);
      if (p === "/api/feed/talk" && req.method === "GET") return feedTalk(env);
      if (p === "/api/feed/poll" && req.method === "POST") return answerPoll(req, env);
      if (p === "/api/feed/comment/report" && req.method === "POST") return reportFeedComment(req, env);
      if (p === "/api/moderation/feed-comments" && req.method === "GET") { if (!(await isAdmin(req, env))) return json({ error: "Unauthorized" }, 401); return listFeedCommentModeration(req, env); }
      if (p === "/api/moderation/feed-comments/review" && req.method === "POST") { if (!(await isAdmin(req, env))) return json({ error: "Unauthorized" }, 401); return reviewFeedComment(req, env); }
      if (p === "/api/business/magic" && req.method === "POST") return requestMagicLink(req, env);
      if (p === "/api/business/verify" && req.method === "POST") return verifyMagicLink(req, env);
      if (p === "/api/business/posts" && req.method === "POST") return submitBusinessPost(req, env);
      if (p === "/api/business/report" && req.method === "POST") return reportBusinessPost(req, env);
      if (p === "/api/admin/business-posts" && req.method === "GET") {
        if (!(await isAdmin(req, env))) return json({ error: "Not authorised" }, 401);
        return listModerationQueue(req, env);
      }
      if (p === "/api/admin/business-posts/review" && req.method === "POST") {
        if (!(await isAdmin(req, env))) return json({ error: "Not authorised" }, 401);
        return reviewBusinessPost(req, env);
      }
      if (p === "/api/admin/business-blocklist" && req.method === "POST") {
        if (!(await isAdmin(req, env))) return json({ error: "Not authorised" }, 401);
        return manageBlocklist(req, env);
      }
      if (p === "/api/geocode" && req.method === "GET") {
        const pc = url.searchParams.get("postcode") ?? "";
        if (!pc) return json({ error: "Postcode needed" }, 400);
        return json(await geocode(env, pc));
      }
      if (p.startsWith("/api/admin/")) {
        if (!(await isAdmin(req, env))) return json({ error: "Not allowed" }, 401);
        if (p === "/api/admin/check") return json({ ok: true });
        if (p === "/api/admin/items" && req.method === "GET") {
          const rows = (await env.DB.prepare(
            `SELECT i.*, (SELECT COUNT(*) FROM reports r WHERE r.item_id=i.id) AS report_count FROM items i ORDER BY i.created_at DESC LIMIT 100`
          ).all<Row>()).results;
          const t = now();
          return json({ items: rows.map(r => ({ ...dto(r), reportCount: r.report_count, live: !r.hidden && r.end_at > t && r.report_count < AUTO_HIDE_REPORTS })) });
        }
        if (p === "/api/admin/submissions" && req.method === "GET") {
          const rows = (await env.DB.prepare(`SELECT id,type,category,title,place_name,postcode,value_label,duration_sec,source_url,contact,created_at,online,logo FROM submissions WHERE status='pending' ORDER BY created_at ASC LIMIT 100`).all<Row>()).results;
          return json({ submissions: rows });
        }
        if (p === "/api/admin/submission" && req.method === "POST") {
          const b = (await readJson(req)) as { id?: number; action?: string };
          const sub = b.id ? await env.DB.prepare("SELECT * FROM submissions WHERE id=? AND status='pending'").bind(b.id).first<Row>() : null;
          if (!sub) return json({ error: "Not found" }, 404);
          if (b.action === "reject") { await env.DB.prepare("UPDATE submissions SET status='rejected' WHERE id=?").bind(sub.id).run(); return json({ ok: true }); }
          if (b.action !== "approve" && b.action !== "approve_nologo") return json({ error: "Bad action" }, 400);
          await publishSubmission(env, sub, b.action === "approve");
          return json({ ok: true });
        }
        if (p === "/api/admin/sources" && req.method === "GET") {
          const rows = (await env.DB.prepare(
            `SELECT source, ran_at, fetched, saved, skipped, error FROM source_runs WHERE id IN (SELECT MAX(id) FROM source_runs GROUP BY source) ORDER BY source`
          ).all<Row>()).results;
          return json({ sources: rows });
        }
        if (p.startsWith("/api/admin/office/") && req.method === "POST") {
          const b = (await readJson(req)) as Row;
          const id = String(b.id ?? "");
          if (p === "/api/admin/office/run" && MACHINES.some(m => m.id === id)) {
            // Starts in the background and answers at once, so a slow machine never freezes the phone.
            ctx.waitUntil((async () => {
              try {
                if (id === "collector") await runCollectors(env);
                else if (id === "mapper") { await fixAreas(env); await runCollectors(env, OSM_ADAPTERS); }
                else if (id === "pump") await syncFuel(env);
                else if (id === "janitor") await cleanup(env);
                else if (id === "alerts") await notifyAll(env);
                else if (id === "watch") await watchSources(env);
                else if (id === "editor") { await edit(env); await stamp(env, "editor"); return; }
                else if (id === "explorer") { await explore(env); await stamp(env, "explorer"); return; }
                else if (id === "checker" || id === "sniffer") { const nose = !(await isPaused(env, "sniffer")); await checkOffers(env, undefined, nose); if (nose) await stamp(env, "sniffer"); await stamp(env, "checker"); return; }
                else if (id === "speaker") await air(env, dto, (title, body) => pushAdmin(env, title, body, "/office#kirim", `r4l-post-${Math.floor(Date.now() / 1000)}`), c => draw(env, c), c => film(env, c));
                else if (id === "brain") { await officeTick(env); return; }
                else if (DEPTS[id]) { await deptTick(env, deptDeps(env, ctx), e => { throw e; }, id); return; }
                await stamp(env, id);
              } catch (e) { Sentry.captureException(e); }
            })());
            return json({ ok: true, started: id });
          }
          if (p === "/api/admin/office/pause" && MACHINES.some(m => m.id === id)) { await setPaused(env, id, !!b.paused); return json({ ok: true }); }
          if (p === "/api/admin/office/step") return (await putAside(env, id, Number(b.days) || 1)) ? json({ ok: true }) : json({ error: "Bad request" }, 400);
          if (p === "/api/admin/office/job") { await setJob(env, id, !!b.done); return json({ ok: true }); }
          if (p === "/api/admin/office/push") {
            if (b.off) { await removePushDevice(env, String(b.endpoint ?? "")); return json({ ok: true }); }
            const sub = (b.subscription ?? {}) as Row;
            return (await addPushDevice(env, String(sub.endpoint ?? ""), String(sub.keys?.p256dh ?? ""), String(sub.keys?.auth ?? ""))) ? json({ ok: true }) : json({ error: "Bad subscription" }, 400);
          }
          // Several finds answered together: the ticked ones go live, the others leave the desk.
          if (p === "/api/admin/office/pull") return (await pull(env, Number(b.id))) ? json({ ok: true }) : json({ error: "Not found" }, 404);
          if (p === "/api/admin/office/finds") {
            const list = (x: unknown) => (Array.isArray(x) ? x : []).slice(0, 40), use = list(b.use) as { id: number; title?: string }[]; let live = 0, gone = 0;
            for (const f of use) if (await answerFind(env, Number(f.id), true, String(f.title ?? ""))) live++;
            for (const n of list(b.drop)) if (await answerFind(env, Number(n), false, "")) gone++;
            return json({ ok: true, live, gone });
          }
          if (p === "/api/admin/office/find") return (await answerFind(env, Number(b.id), !!b.use, String(b.title ?? ""))) ? json({ ok: true }) : json({ error: "Not found" }, 404);
          if (p === "/api/admin/office/aired") { const at = b.done ? now() : null, post = Number(b.id); if (post > 0) await env.DB.prepare("UPDATE air_post SET wa_at=? WHERE id=?").bind(at, post).run(); else await env.DB.prepare("UPDATE air_day SET wa_at=? WHERE day=?").bind(at, londonNow().day).run(); return json({ ok: true }); }
          if (p === "/api/admin/office/telegram-find") { if (!env.TELEGRAM_TOKEN) return json({ error: "Token bot belum ada di Cloudflare." }, 400); try { return json(await telegramFind(env)); } catch (e) { return json({ error: (e as Error).message }, 400); } }
          if (p === "/api/admin/office/telegram-use") return (await telegramUse(env, id)) ? json({ ok: true }) : json({ error: "Channel itu tidak ditemukan lagi." }, 400);
          if (p === "/api/admin/office/test-telegram") { if (!(await telegramReady(env))) return json({ error: "Telegram belum tersambung." }, 400); return (await testTelegram(env)) ? json({ ok: true }) : json({ error: "Bot tersambung, tapi belum punya izin memposting di channel." }, 400); }
          if (p === "/api/admin/office/test-push") return json({ ok: true, ...(await pushAdmin(env, "Radar4Life Office", "Alert di HP-mu berfungsi.")) });
          return json({ error: "Bad request" }, 400);
        }
        if (p === "/api/admin/collect" && req.method === "POST") {
          return json({ results: await runCollectors(env), push: await notifyAll(env) });
        }
        if (p === "/api/admin/img-block" && req.method === "POST") {
          return manageImgBlock(env, (await readJson(req)) as { domain?: string; reason?: string; remove?: boolean } | null);
        }
        if (p === "/api/admin/og-backfill" && req.method === "POST") {
          const b = (await readJson(req)) as { limit?: number } | null;
          return json({ ok: true, ...(await backfillOgImages(env, Number(b?.limit) || 30)) });
        }
        if (p === "/api/admin/item" && req.method === "POST") {
          const b = (await readJson(req)) as Row;
          if (!TYPES.includes(b.type) || !CATS.includes(b.category)) return json({ error: "Bad type or category" }, 400);
          if (!b.title || !b.placeName || !b.postcode) return json({ error: "Title, place and postcode needed" }, 400);
          const g = await geocode(env, String(b.postcode));
          const t = now();
          const end = Number(b.endAt);
          if (!end || end <= t) return json({ error: "End time must be in the future" }, 400);
          const srcUrl = b.sourceUrl ? String(b.sourceUrl).slice(0, 300) : null;
          const og = srcUrl ? await resolveOgImageCached(env, srcUrl, null, true).catch(() => ({ imageUrl: null })) : { imageUrl: null };
          await env.DB.prepare(
            `INSERT INTO items (type,category,title,place_name,postcode,lat,lng,start_at,end_at,value_label,saving_pence,source,source_url,checked_at,sponsored,hidden,created_at,og_image_url,og_checked_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,?,?)`
          ).bind(b.type, b.category, String(b.title).slice(0, 140), String(b.placeName).slice(0, 100), String(b.postcode).toUpperCase().trim(), g.lat, g.lng,
            Number(b.startAt) || t, end, String(b.valueLabel ?? "").slice(0, 30), Math.round((Number(b.savingPounds) || 0) * 100),
            String(b.source || "manual").slice(0, 40), srcUrl, t, b.sponsored ? 1 : 0, t, og.imageUrl, t).run();
          return json({ ok: true, ogImageUrl: og.imageUrl });
        }
        if (p === "/api/admin/action" && req.method === "POST") {
          const b = (await readJson(req)) as { id?: number; action?: string };
          if (!b.id) return json({ error: "Bad request" }, 400);
          if (b.action === "recheck") {
            await env.DB.prepare("DELETE FROM reports WHERE item_id=?").bind(b.id).run();
            const it = await env.DB.prepare("SELECT source_url, website, og_image_url FROM items WHERE id=?").bind(b.id).first<{ source_url: string | null; website: string | null; og_image_url: string | null }>();
            if (it && !it.og_image_url && (it.source_url || it.website)) {
              const og = await resolveOgImageCached(env, it.source_url, it.website, true).catch(() => ({ imageUrl: null }));
              await env.DB.prepare("UPDATE items SET checked_at=?, og_image_url=?, og_checked_at=? WHERE id=?").bind(now(), og.imageUrl, now(), b.id).run();
            } else {
              await env.DB.prepare("UPDATE items SET checked_at=? WHERE id=?").bind(now(), b.id).run();
            }
          } else if (b.action === "delete") {
            await env.DB.batch([
              env.DB.prepare("DELETE FROM reports WHERE item_id=?").bind(b.id), env.DB.prepare("DELETE FROM votes WHERE item_id=?").bind(b.id),
              env.DB.prepare("DELETE FROM saved WHERE item_id=?").bind(b.id), env.DB.prepare("DELETE FROM items WHERE id=?").bind(b.id),
            ]);
          } else if (b.action === "nologo") {
            // A venue asks for its logo to come down: its offers lose it and the stored image is deleted.
            const it = await env.DB.prepare("SELECT logo_id, place_name, postcode FROM items WHERE id=?").bind(b.id).first<Row>();
            if (it?.logo_id) await env.DB.batch([
              env.DB.prepare("UPDATE items SET logo_id=NULL WHERE lower(place_name)=lower(?) AND postcode=?").bind(it.place_name, it.postcode),
              env.DB.prepare("DELETE FROM venue_logos WHERE venue_key=?").bind(venueKey(it.place_name, it.postcode)),
            ]);
          } else return json({ error: "Bad action" }, 400);
          return json({ ok: true });
        }
      }
      return json({ error: "Not found" }, 404);
    } catch (e) {
      if (e instanceof Safe) return json({ error: e.message }, e.status);
      console.error("api error", p, e instanceof Error ? e.message : e);
      return json({ error: "Something went wrong. Please try again." }, 500);
    }
}

export default Sentry.withSentry(
  (env: Env) => ({
    dsn: env.SENTRY_DSN,
    tracesSampleRate: 0.1,
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, stackFrameVariables: false },
  }),
  handler,
);

import { NOTICE, feedGuess } from "../src/today.ts";
import type { Env } from "./index";
import type { Candidate } from "./collector";
import { saveSport } from "./sport";
import { OA_LEGEND, legendFeedUrl } from "../src/oaPublishers";

/*
  OpenActive: free community sessions published as open data (CC BY 4.0).
  Feeds follow the RPDE spec (openactive.io/realtime-paged-data-exchange): follow `next` page by page,
  the last page is the one with empty `items` and a `next` equal to the URL just requested.
  Because a feed only tells us about CHANGES, recurring sessions are kept in oa_series and the next
  occurrences are worked out from there on every run.
  Credit shown in the app footer: "Open Sessions" (London Sport), https://openactive.opensessions.io/
*/

export const OA_FEEDS = [
  { id: "os-series", url: "https://opensessions.io/api/rpde/session-series" },
  { id: "os-events", url: "https://opensessions.io/api/rpde/events" },
  { id: "gg-events", url: "https://www.goodgym.org/api/openactive/events" }, // GoodGym, CC BY 4.0
  // Everyone Active (Gladstone platform), CC BY 4.0, no key. Prices are in the feed, so only public prices up to £5 are kept.
  { id: "ea-series", url: "https://opendata.leisurecloud.live/api/feeds/EveryoneActive-live-session-series", maxPrice: 5 },
  // Places Leisure (Gladstone platform), CC BY 4.0, attribution "Places Leisure". Checked 5 Dec 2026 on the dataset page.
  { id: "pl-series", url: "https://opendata.leisurecloud.live/api/feeds/PlacesLeisure-live-session-series", maxPrice: 5 },
  // Better (GLL), CC BY 4.0, attribution "Better"; robots.txt allows everything. Checked 5 Dec 2026.
  { id: "bt-series", url: "https://better-admin.org.uk/api/openactive/better/session-series", maxPrice: 5, cursor: "bt-series@2" },
  // Legend-platform operators and councils across the UK (CC BY 4.0, list and credits in src/oaPublishers.ts). Only free and up to £5 are kept.
  ...OA_LEGEND.map(p => ({ id: `lg-${p.sub}`, url: legendFeedUrl(p.sub), maxPrice: 5 })),
] as Feed[];
// `cursor`: a feed only sends changes, so after the parser learns to read something it used to skip, give the feed a new cursor name to read it from the start again
// (Better, 21 Dec 2026: the P7D fix alone changed nothing because the old bookmark was already past every item).
export type Feed = { id: string; url: string; maxPrice?: number; cursor?: string };

// One cron run cannot follow every feed (about 8 D1 queries per page, about 1000 per invocation), so the feeds are taken in rotating groups.
const OA_PER_RUN = 6;

const OA_PAGES = 5;       // pages followed per run (resumes from the saved cursor next run); kept low: every page costs about 8 D1 queries and one invocation may make about 1000
const OA_WRITE_BUDGET = 1500; // max rows upserted per cron run across all feeds (Workers Paid: 50 million rows written a month are included)
const OA_WINDOW_DAYS = 5; // show sessions starting within this many days
const OA_PER_VENUE = 3;    // different activities shown per venue (its full timetable is in the map's Sport layer)
const OA_MAX = 2500;       // safety cap for the whole UK
const UA = "Radar4Life/1.0 (hello@radar4life.com)";
const UK = { minLat: 49.8, maxLat: 61, minLng: -8.7, maxLng: 1.8 };

export const OA_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS oa_cursor (feed TEXT PRIMARY KEY, next TEXT NOT NULL, updated INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS oa_series (key TEXT PRIMARY KEY, title TEXT NOT NULL, place TEXT NOT NULL, postcode TEXT, lat REAL, lng REAL, url TEXT, sched TEXT, start_at INTEGER, end_at INTEGER, family INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL, price REAL NOT NULL DEFAULT 0)`,
];

type Sched = { d: number[]; s: string; e: string; from?: string; to?: string };
export type SeriesRow = {
  key: string; title: string; place: string; postcode: string | null; lat: number | null; lng: number | null;
  url: string | null; sched: Sched[] | null; start_at: number | null; end_at: number | null; family: number; price: number;
};

/* ---------- parsing ---------- */
const first = (v: any) => (Array.isArray(v) ? v[0] : v);
const str = (v: any) => (typeof v === "string" ? v.trim() : "");
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const dayNo = (v: unknown) => DAYS.indexOf(String(v ?? "").split(/[/:#]/).pop()!.toLowerCase());
const hhmm = (v: unknown) => (/^\d{1,2}:\d{2}/.test(String(v ?? "")) ? String(v).slice(0, 5).padStart(5, "0") : "");
const dateOnly = (v: unknown) => (/^\d{4}-\d{2}-\d{2}/.test(String(v ?? "")) ? String(v).slice(0, 10) : undefined);
const epoch = (v: unknown) => { const t = Date.parse(String(v ?? "")); return Number.isFinite(t) ? Math.floor(t / 1000) : 0; };

function isFree(base: any, data: any) {
  if (data?.isAccessibleForFree === true || base?.isAccessibleForFree === true) return true;
  const offers = [].concat(data?.offers ?? base?.offers ?? []) as any[];
  return offers.length > 0 && offers.every(o => o && o.price !== undefined && o.price !== null && Number(o.price) === 0);
}

// Lowest public price up to `max` pounds. Offers named "staff" and £0 offers are ignored: a £0 offer without isAccessibleForFree
// is often a member or staff price, so it is never shown as Free.
function cheapPrice(base: any, data: any, max: number): number | null {
  const offers = [].concat(data?.offers ?? base?.offers ?? []) as any[];
  const prices = offers
    .filter(o => o && !/staff|employee/i.test(`${o.name ?? ""} ${o.identifier ?? ""} ${o.description ?? ""}`) && (o.priceCurrency ?? "GBP") === "GBP")
    .map(o => Number(o.price)).filter(n => Number.isFinite(n) && n > 0);
  if (!prices.length) return null;
  const low = Math.min(...prices);
  return low <= max ? low : null;
}

/** Turns one RPDE item's data into a row, or null when it is not a free (or, for cheap feeds, cheap), mappable, UK session. */
export function parseItem(feed: string, id: string, data: any, maxPrice?: number): SeriesRow | null {
  if (!data || typeof data !== "object") return null;
  const base = data.superEvent && typeof data.superEvent === "object" ? data.superEvent : {};
  let price = 0;
  if (maxPrice) { const c = cheapPrice(base, data, maxPrice); if (c === null) return null; price = c; }
  else if (!isFree(base, data)) return null;
  const title = (str(data.name) || str(base.name)).slice(0, 140);
  const loc = first(data.location ?? base.location) ?? {};
  const place = (str(loc.name) || str(loc?.address?.addressLocality)).slice(0, 100);
  const postcode = str(loc?.address?.postalCode).toUpperCase() || null;
  const lat = Number(loc?.geo?.latitude), lng = Number(loc?.geo?.longitude);
  const hasGeo = Number.isFinite(lat) && Number.isFinite(lng) && lat >= UK.minLat && lat <= UK.maxLat && lng >= UK.minLng && lng <= UK.maxLng;
  if (!title || !place || (!hasGeo && !postcode) || NOTICE.test(title) || /cancel|postpone/i.test(str(data.eventStatus))) return null;
  const url = [str(data.url), str(base.url)].find(u => /^https:\/\//.test(u)) ?? null;
  const family = /\b(kids?|child(ren)?|famil(y|ies)|toddlers?|babies|baby|junior|youth)\b/i.test(title) ? 1 : 0;

  const sched: Sched[] = [];
  for (const e of [].concat(data.eventSchedule ?? base.eventSchedule ?? []) as any[]) {
    const freq = str(e?.repeatFrequency);
    if (freq && freq !== "P1W" && freq !== "P7D") continue; // only weekly patterns are mapped, never guessed (P7D is the same as P1W: Better writes it this way)
    const d = ([].concat(e?.byDay ?? []) as unknown[]).map(dayNo).filter(n => n >= 0);
    const s = hhmm(e?.startTime), en = hhmm(e?.endTime);
    if (!d.length || !s || !en) continue;
    sched.push({ d, s, e: en, from: dateOnly(e?.startDate), to: dateOnly(e?.endDate) });
  }
  const start = epoch(data.startDate);
  let end = epoch(data.endDate);
  if (!sched.length) {
    if (!start) return null;
    if (end <= start) end = start + 3600;
  }
  return {
    key: `${feed}:${id}`, title, place, postcode, lat: hasGeo ? lat : null, lng: hasGeo ? lng : null, url,
    sched: sched.length ? sched : null, start_at: sched.length ? null : start, end_at: sched.length ? null : end, family, price,
  };
}

/* ---------- Europe/London time ---------- */
const LDN = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
function ldn(sec: number) {
  const p: Record<string, string> = {};
  for (const x of LDN.formatToParts(new Date(sec * 1000))) p[x.type] = x.value;
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute);
  return { y: +p.year, m: +p.month, d: +p.day, offsetMin: Math.round((asUtc - sec * 1000) / 60000) };
}
function localToEpoch(y: number, m: number, d: number, hh: number, mm: number) {
  const guess = Date.UTC(y, m - 1, d, hh, mm) / 1000;
  let t = guess - ldn(guess).offsetMin * 60;
  t = guess - ldn(t).offsetMin * 60;
  return t;
}

/** Upcoming occurrences of a row between `from` and `from + days`, as {start,end} epoch seconds. */
export function occurrences(r: SeriesRow, from: number, days: number): { start: number; end: number }[] {
  const to = from + days * 86400;
  if (!r.sched) {
    return r.start_at && r.end_at && r.end_at > from && r.start_at < to ? [{ start: r.start_at, end: r.end_at }] : [];
  }
  const out: { start: number; end: number }[] = [];
  const p0 = ldn(from);
  const day0 = Date.UTC(p0.y, p0.m - 1, p0.d);
  for (let k = 0; k <= days; k++) {
    const dt = new Date(day0 + k * 86400000);
    const y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate(), dow = dt.getUTCDay();
    const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    for (const s of r.sched) {
      if (!s.d.includes(dow) || (s.from && iso < s.from) || (s.to && iso > s.to)) continue;
      const [sh, sm] = s.s.split(":").map(Number), [eh, em] = s.e.split(":").map(Number);
      const start = localToEpoch(y, m, d, sh, sm);
      let end = localToEpoch(y, m, d, eh, em);
      if (end <= start) end += 86400; // finishes after midnight
      if (end > from && start < to) out.push({ start, end });
    }
  }
  return out;
}

/** True when a row can never show again: a one-off that has ended, or a schedule whose last date has passed. */
function isOver(r: SeriesRow, nowSec: number): boolean {
  if (!r.sched) return !r.end_at || r.end_at <= nowSec;
  const today = new Date((nowSec - 86400) * 1000).toISOString().slice(0, 10);
  return r.sched.every(s => !!s.to && s.to < today);
}

const activity = (t: string) => t.toLowerCase().replace(/\s+(mon|tue|wed|thu|fri|sat|sun)\w*\b.*$/, "").replace(/\s+(slow|med|medium|fast)\b.*$/, "").trim();
/** Up to `n` different activities per venue, each as its next session. Free ones first, then the soonest; a session already under way counts as later than one still to come. */
export function perVenue(list: Candidate[], nowSec: number, n: number): Candidate[] {
  const venues = new Map<string, Candidate[]>();
  for (const c of list) {
    const k = c.lat == null || c.lng == null ? `${c.placeName}|${c.postcode ?? ""}`.toLowerCase() : `${c.lat.toFixed(4)},${c.lng.toFixed(4)}`;
    (venues.get(k) ?? venues.set(k, []).get(k)!).push(c);
  }
  const rank = (c: Candidate) => (c.valueLabel === "Free" ? 0 : 1e10) + ((c.startAt ?? 0) < nowSec ? 1e9 : 0) + ((c.startAt ?? 0) - nowSec);
  const queues = [...venues.values()].map(v => {
    const seen = new Set<string>();
    return v.sort((a, b) => rank(a) - rank(b)).filter(c => { const a = activity(c.title); if (seen.has(a) || seen.size >= n) return false; seen.add(a); return true; });
  });
  const out: Candidate[] = [];
  for (let i = 0; i < n; i++) for (const q of queues) if (i < q.length) out.push(q[i]); // one per venue first, so a cap never drops a whole venue
  return out;
}

/* ---------- RPDE walker ---------- */
async function syncFeed(env: Env, feed: Feed, t: number, budget: { left: number }) {
  const saved = await env.DB.prepare("SELECT next FROM oa_cursor WHERE feed=?").bind(feed.cursor ?? feed.id).first<{ next: string }>();
  let url = saved?.next ?? feed.url;
  const origin = new URL(feed.url).origin;
  for (let page = 0; page < OA_PAGES && budget.left > 0; page++) {
    const r = await fetch(url, { headers: { accept: "application/json", "user-agent": UA } });
    if (r.status === 503) throw new Error(`${feed.id}: feed asked us to wait (503)`);
    if (r.status === 404 || r.status === 410) throw new Error(`${feed.id}: feed gone (${r.status})`);
    if (!r.ok) throw new Error(`${feed.id}: HTTP ${r.status}`);
    const d = (await r.json()) as any;
    const items: any[] = Array.isArray(d?.items) ? d.items : [];
    // Only changes are written (D1 free plan: 100k rows written per day). Items that are not free/cheap, not UK or already
    // over are never stored; a key is deleted only when it is actually stored.
    const keys = items.filter(it => it && it.id !== undefined && it.id !== null).map(it => `${feed.id}:${it.id}`);
    const stored = new Map<string, any>();
    for (let i = 0; i < keys.length; i += 90) {
      const part = keys.slice(i, i + 90);
      const { results } = await env.DB.prepare(
        `SELECT key,title,place,postcode,lat,lng,url,sched,start_at,end_at,family,price FROM oa_series WHERE key IN (${part.map(() => "?").join(",")})`
      ).bind(...part).all<any>();
      for (const s of results ?? []) stored.set(s.key, s);
    }
    const dels: string[] = [];
    const rows: SeriesRow[] = [];
    for (const it of items) {
      if (!it || it.id === undefined || it.id === null) continue;
      const key = `${feed.id}:${it.id}`;
      const row = it.state === "deleted" ? null : parseItem(feed.id, String(it.id), it.data, feed.maxPrice);
      if (!row || isOver(row, t)) { if (stored.has(key)) dels.push(key); continue; }
      const old = stored.get(key);
      const sched = row.sched ? JSON.stringify(row.sched) : null;
      if (old && old.title === row.title && old.place === row.place && old.postcode === row.postcode && old.lat === row.lat && old.lng === row.lng
        && old.url === row.url && old.sched === sched && old.start_at === row.start_at && old.end_at === row.end_at && old.family === row.family && old.price === row.price) continue;
      rows.push(row);
    }
    // Never write more than the run's budget: if a page has more changes, write what fits and stay on this page (the rest is picked up next run).
    const cut = rows.length + dels.length > budget.left;
    const take = Math.max(0, budget.left - dels.length);
    const fit = rows.slice(0, take), ups: D1PreparedStatement[] = [];
    for (let i = 0; i < fit.length; i += 7) { // 13 values a row, D1 allows 100 per statement
      const part = fit.slice(i, i + 7);
      ups.push(env.DB.prepare(`INSERT OR REPLACE INTO oa_series (key,title,place,postcode,lat,lng,url,sched,start_at,end_at,family,updated,price) VALUES ${part.map(() => "(?,?,?,?,?,?,?,?,?,?,?,?,?)").join(",")}`)
        .bind(...part.flatMap(row => [row.key, row.title, row.place, row.postcode, row.lat, row.lng, row.url, row.sched ? JSON.stringify(row.sched) : null, row.start_at, row.end_at, row.family, t, row.price])));
    }
    const stmts: D1PreparedStatement[] = [];
    for (let i = 0; i < dels.length; i += 90) {
      const part = dels.slice(i, i + 90);
      stmts.push(env.DB.prepare(`DELETE FROM oa_series WHERE key IN (${part.map(() => "?").join(",")})`).bind(...part));
    }
    stmts.push(...ups);
    budget.left -= fit.length + dels.length;
    for (let i = 0; i < stmts.length; i += 100) await env.DB.batch(stmts.slice(i, i + 100));
    if (cut) break; // cursor stays: this page is finished next run (rows already written now count as unchanged)
    let next = "";
    try { const n = new URL(String(d?.next ?? ""), url); if (n.origin === origin) next = n.toString(); } catch { /* bad next */ }
    if (!next) break; // never follow a link to another site
    await env.DB.prepare("INSERT OR REPLACE INTO oa_cursor (feed,next,updated) VALUES (?,?,?)").bind(feed.cursor ?? feed.id, next, t).run();
    if (items.length === 0 && next === url) break; // last page reached
    url = next;
  }
}

/** Syncs the feeds, then lists the free sessions starting soon. One broken feed never blocks the other. */
export async function fetchOpenActive(env: Env, nowSec: number): Promise<Candidate[]> {
  const errors: string[] = [];
  const budget = { left: OA_WRITE_BUDGET };
  // Every feed gets an equal slice of the write budget, so one big first sync (e.g. Places Leisure) cannot starve the others.
  // A slice a feed does not use (it is caught up) is left for the feeds after it.
  const groups = Math.ceil(OA_FEEDS.length / OA_PER_RUN);
  const g = Math.floor(nowSec / 1800) % groups;
  const todo = OA_FEEDS.filter((_, i) => i % groups === g);
  for (const [k, f] of todo.entries()) {
    const mine = { left: Math.floor(budget.left / (todo.length - k)) };
    const before = mine.left;
    try { await syncFeed(env, f, nowSec, mine); } catch (e) { errors.push(e instanceof Error ? e.message : String(e)); }
    budget.left -= before - mine.left;
  }
  const { results } = await env.DB.prepare(
    "SELECT key,title,place,postcode,lat,lng,url,sched,start_at,end_at,family,price FROM oa_series WHERE sched IS NOT NULL OR end_at>?"
  ).bind(nowSec).all<any>();
  const out: Candidate[] = [];
  for (const row of results ?? []) {
    let sched: Sched[] | null = null;
    try { sched = row.sched ? JSON.parse(row.sched) : null; } catch { continue; }
    for (const o of occurrences({ ...row, sched }, nowSec, OA_WINDOW_DAYS)) {
      if (feedGuess({ title: row.title, source: "openactive", sourceUrl: row.url, startAt: o.start })) continue; // a timetable does not know about Christmas
      out.push({
        extId: `${row.key}:${o.start}`,
        type: row.price > 0 ? "events" : "free",
        category: row.family ? "family" : "entertainment",
        title: row.title.replace(/(\s*-\s*duplicate)+\s*$/i, ""), // a publisher copied its own listing and left the word in the name
        placeName: row.place,
        postcode: row.postcode ?? undefined,
        lat: row.lat ?? undefined,
        lng: row.lng ?? undefined,
        startAt: o.start,
        endAt: o.end,
        valueLabel: row.price > 0 ? `£${row.price.toFixed(2)}` : "Free",
        sourceUrl: row.url ?? undefined,
      });
    }
  }
  // The same session can come twice: from two feeds (an operator and an aggregator), or twice inside one feed. The pipeline only matches ids per source,
  // so here the SAME title, venue and start time (ignoring case, spaces and punctuation) is kept once. The first feed in OA_FEEDS wins.
  const sq = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
  const seen = new Set<string>();
  const uniq = out.filter(c => { if (NOTICE.test(c.title)) return false; const k = `${sq(c.title)}|${sq(c.placeName)}|${c.startAt}`; if (seen.has(k)) return false; seen.add(k); return true; });
  out.length = 0; out.push(...uniq);
  if (errors.length && out.length === 0) throw new Error(errors.join("; "));
  try { await saveSport(env, out, nowSec); } catch { /* the map layer is extra: never stop the collector for it */ }
  // Every venue in the UK gets a few different activities (its next session of each), so no city is favoured and no venue fills the list.
  return perVenue(out, nowSec, OA_PER_VENUE).slice(0, OA_MAX);
}

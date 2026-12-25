import type { Env } from "./index";
import { miles, now } from "./index";
import { readJson } from "./auth";
import { cat6Of, isCat6, isFamilyItem } from "../src/categories";
import { domainOf, fetchOgImage, warmOgForItems } from "./og";
import { imgProxyPath } from "./imgproxy";
import { pushAdmin } from "./office";
import { weekKey } from "../src/talk.ts";
export { fetchOgImage };

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const DAY = 86400;
/** What people can comment on: an offer, a business post, or our own weekly question. All of it is published by us; visitors comment and vote, they do not start posts. */
const KEY = /^(?:(?:biz|item):\d{1,16}|talk:20\d\dw[0-5]\d)$/;

export const FEED_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS feed_votes (post_key TEXT NOT NULL, device_id TEXT NOT NULL, v INTEGER NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (post_key, device_id))`,
  `CREATE INDEX IF NOT EXISTS idx_feed_votes_post ON feed_votes (post_key)`,
  `CREATE TABLE IF NOT EXISTS feed_comments (id INTEGER PRIMARY KEY AUTOINCREMENT, post_key TEXT NOT NULL, body TEXT NOT NULL, nick TEXT NOT NULL DEFAULT '', device_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', hidden INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_feed_comments_post ON feed_comments (post_key, status, hidden, created_at)`,
  `CREATE TABLE IF NOT EXISTS feed_comment_reports (comment_id INTEGER NOT NULL, device_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (comment_id, device_id))`,
  `CREATE INDEX IF NOT EXISTS idx_feed_comment_reports ON feed_comment_reports (comment_id, created_at)`,
];

export const FEED_MIGRATIONS = [
  `ALTER TABLE business_posts ADD COLUMN cover_image_url TEXT`,
];

export type FeedPost = {
  postKey: string;
  itemId: number | null;
  kind: "business" | "curated";
  source: string;
  sourceLabel: "Posted by the business" | "Checked by us" | "Official feed";
  author: string;
  title: string;
  summary: string;
  category: string;
  family: boolean;
  type: string;
  pureFree: boolean;
  valueLabel: string;
  conditions: string | null;
  startAt: number;
  endAt: number;
  officialEndAt: number | null;
  postedAt: number;
  checkedAt: number;
  humanVerified: boolean;
  online: boolean;
  postcode: string;
  lat: number;
  lng: number;
  distanceMiles: number | null;
  websiteUrl: string | null;
  coverImageUrl: string | null;
  imageDomain: string | null;
  sponsored: boolean;
  affiliate: boolean;
  up: number;
  down: number;
  mine: 0 | 1 | -1;
  commentsCount: number;
};

const SPEND_FREE_RE = /\b(when you spend|spend £|adult spends|with an? (full[- ]price )?(adult|qualifying|mattress|order)|with every order|with 2 |per adult|£\d+\+?\s*(spend|delivery|entry|tuesday)|paid membership|groups? of \d+)/i;

function isPureFree(type: string, title: string, valueLabel: string, spendRequired = false): boolean {
  if (spendRequired) return false;
  return type === "free" && !SPEND_FREE_RE.test(`${title} ${valueLabel}`);
}

const decodeOgUrl = (u: string | null | undefined) =>
  u ? u.replace(/&amp;/gi, "&").replace(/&#38;/g, "&") : null;
const cleanAuthor = (s: string) => s.replace(/^(\w+)\s+(.+)\s+\1$/i, "$1 $2").trim();

/* ---------- GET /api/feed ---------- */
export async function getFeed(req: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
  const url = new URL(req.url);
  const lat = parseFloat(url.searchParams.get("lat") ?? "");
  const lng = parseFloat(url.searchParams.get("lng") ?? "");
  const hasLoc = Number.isFinite(lat) && Number.isFinite(lng);
  const catFilter = url.searchParams.get("cat") ?? "all";
  const pureFreeOnly = url.searchParams.get("free") === "1";
  const deviceId = (url.searchParams.get("d") ?? "").trim().slice(0, 64);
  const limit = Math.min(80, Math.max(10, parseInt(url.searchParams.get("limit") ?? "40", 10) || 40));
  const offset = Math.max(0, parseInt(url.searchParams.get("offset") ?? "0", 10) || 0);
  const t = now();

  // 1) Approved, non-expired business posts
  const bizRows = (await env.DB.prepare(
    `SELECT id, item_id, business_name, category, family_tag, title, value_label, conditions, spend_required, effective_type,
            start_at, end_at, is_online, postcode, lat, lng, url, cover_image_url, human_verified_at, created_at
     FROM business_posts
     WHERE status='approved' AND end_at>?
     ORDER BY created_at DESC LIMIT 60`
  ).bind(t).all<Record<string, any>>()).results;

  // 2) Verified curated & official feed items: fetch genuinely nearby local items first (within ~60 mi) + UK-wide curated/official pool.
  const localBox = hasLoc
    ? (await env.DB.prepare(
        `SELECT i.id, i.type, i.category, i.title, i.place_name, i.postcode, i.lat, i.lng,
                i.start_at, i.end_at, i.official_end_at, i.value_label, i.source, i.source_url,
                i.website, i.image_url, i.geo_img, i.og_image_url, i.og_checked_at, i.checked_at, i.created_at, i.sponsored, i.online
         FROM items i
         WHERE i.hidden=0 AND i.online=0 AND i.end_at>? AND i.start_at<=?
           AND (i.official_end_at IS NULL OR i.official_end_at>?)
           AND i.source IN ('curated','manual','community','openactive','ticketmaster','awin','tickts')
           AND i.lat BETWEEN ? AND ? AND i.lng BETWEEN ? AND ?
           AND (SELECT COUNT(*) FROM reports r WHERE r.item_id=i.id) < 3
         ORDER BY i.checked_at DESC
         LIMIT 400`
      ).bind(t, t, t, lat - 0.9, lat + 0.9, lng - 1.4, lng + 1.4).all<Record<string, any>>()).results
    : [];

  const ukPool = (await env.DB.prepare(
    `SELECT i.id, i.type, i.category, i.title, i.place_name, i.postcode, i.lat, i.lng,
            i.start_at, i.end_at, i.official_end_at, i.value_label, i.source, i.source_url,
            i.website, i.image_url, i.geo_img, i.og_image_url, i.og_checked_at, i.checked_at, i.created_at, i.sponsored, i.online
     FROM items i
     WHERE i.hidden=0 AND i.end_at>? AND i.start_at<=?
       AND (i.official_end_at IS NULL OR i.official_end_at>?)
       AND i.source IN ('curated','manual','openactive','ticketmaster','awin','tickts')
       AND (SELECT COUNT(*) FROM reports r WHERE r.item_id=i.id) < 3
     ORDER BY CASE i.source WHEN 'curated' THEN 0 WHEN 'manual' THEN 1 ELSE 2 END, i.checked_at DESC
     LIMIT 1200`
  ).bind(t, t, t).all<Record<string, any>>()).results;

  const seenIds = new Set<number>();
  const itemRows: Record<string, any>[] = [];
  for (const r of [...localBox, ...ukPool]) {
    const id = Number(r.id);
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    itemRows.push(r);
  }
  const itemRowMap = new Map<number, Record<string, any>>(itemRows.map(r => [Number(r.id), r]));

  const posts: FeedPost[] = [];
  const seenKeys = new Set<string>();

  for (const b of bizRows) {
    const postKey = `biz:${b.id}`;
    const dist = !b.is_online && hasLoc ? miles(lat, lng, Number(b.lat), Number(b.lng)) : null;
    const pureFree = isPureFree(b.effective_type, b.title, b.value_label, !!b.spend_required);
    posts.push({
      postKey,
      itemId: b.item_id ? Number(b.item_id) : null,
      kind: "business",
      source: "business",
      sourceLabel: "Posted by the business",
      author: String(b.business_name),
      title: String(b.title),
      summary: String(b.conditions ?? ""),
      category: isCat6(b.category) ? b.category : cat6Of({ category: b.category, source: "business", type: b.effective_type, online: b.is_online }),
      family: !!b.family_tag,
      type: pureFree ? "free" : "deals",
      pureFree,
      valueLabel: String(b.value_label || (pureFree ? "Free" : "Deal")),
      conditions: String(b.conditions ?? ""),
      startAt: Number(b.start_at),
      endAt: Number(b.end_at),
      officialEndAt: Number(b.end_at),
      postedAt: Number(b.created_at),
      checkedAt: b.human_verified_at ? Number(b.human_verified_at) : 0,
      humanVerified: !!b.human_verified_at,
      online: !!b.is_online,
      postcode: String(b.postcode ?? "-"),
      lat: Number(b.lat),
      lng: Number(b.lng),
      distanceMiles: dist != null ? Math.round(dist * 10) / 10 : null,
      websiteUrl: b.url ? String(b.url) : null,
      coverImageUrl: b.cover_image_url ? imgProxyPath("b", Number(b.id), String(b.cover_image_url)) : null,
      imageDomain: domainOf(b.url ? String(b.url) : null),
      sponsored: false,
      affiliate: false,
      up: 0,
      down: 0,
      mine: 0,
      commentsCount: 0,
    });
    seenKeys.add(`${String(b.title).toLowerCase()}|${String(b.business_name).toLowerCase()}`);
  }

  for (const r of itemRows) {
    const dedupe = `${String(r.title).toLowerCase()}|${String(r.place_name).toLowerCase()}`;
    if (seenKeys.has(dedupe)) continue;
    seenKeys.add(dedupe);
    const dist = !r.online && hasLoc ? miles(lat, lng, Number(r.lat), Number(r.lng)) : null;
    const pureFree = isPureFree(String(r.type), String(r.title), String(r.value_label ?? ""));
    const what = { category: String(r.category), source: String(r.source), type: String(r.type), online: !!r.online, title: String(r.title), valueLabel: String(r.value_label ?? ""), placeName: String(r.place_name) }, cat6 = cat6Of(what);
    const officialEnd = r.official_end_at != null ? Number(r.official_end_at) : (r.source === "curated" || r.source === "manual" ? null : Number(r.end_at));
    const sourceLabel = r.source === "curated" || r.source === "manual" ? "Checked by us" : "Official feed";
    const site = r.website ? String(r.website) : (r.source_url && !/openstreetmap\.org/.test(String(r.source_url)) ? String(r.source_url) : null);
    posts.push({
      postKey: `item:${r.id}`,
      itemId: Number(r.id),
      kind: "curated",
      source: String(r.source),
      sourceLabel,
      author: cleanAuthor(String(r.place_name)),
      title: String(r.title),
      // No boilerplate sentence: the venue, price, date and distance are already shown on the post, and the same line on every post made the Feed look uniform.
      summary: "",
      category: cat6,
      family: isFamilyItem(what),
      type: pureFree ? "free" : (String(r.type) === "free" ? "deals" : String(r.type)),
      pureFree,
      valueLabel: String(r.value_label || (pureFree ? "Free" : "Offer")),
      conditions: null,
      startAt: Number(r.start_at),
      endAt: Number(r.end_at),
      officialEndAt: officialEnd,
      postedAt: Number(r.created_at || r.checked_at),
      checkedAt: Number(r.checked_at),
      humanVerified: r.source === "curated" || r.source === "manual",
      online: !!r.online,
      postcode: String(r.postcode ?? "-"),
      lat: Number(r.lat),
      lng: Number(r.lng),
      distanceMiles: dist != null ? Math.round(dist * 10) / 10 : null,
      websiteUrl: site,
      // og:image goes through our own image proxy (visitors never contact the business site). image_url is a photo from a host the CSP already allows.
      coverImageUrl: r.og_image_url ? imgProxyPath("i", Number(r.id), String(r.og_image_url)) : decodeOgUrl(r.image_url ? String(r.image_url) : r.geo_img ? String(r.geo_img) : null),
      imageDomain: domainOf(site),
      sponsored: !!r.sponsored,
      affiliate: String(r.source) === "awin",
      up: 0,
      down: 0,
      mine: 0,
      commentsCount: 0,
    });
  }

  // Photo hygiene (the proxy also drops logos, text graphics and gradients by looking at the file itself).
  // 1) A picture used by 3 or more different offers is the site's default image or logo, not a photo of that offer.
  const titlesPerPic = new Map<string, Set<string>>();
  const picOf = (p: FeedPost) => {
    const r = p.kind === "curated" && p.itemId != null ? itemRowMap.get(p.itemId) : null;
    return r?.og_image_url ? decodeOgUrl(String(r.og_image_url)) : null;
  };
  for (const p of posts) {
    const k = picOf(p);
    if (!k) continue;
    if (!titlesPerPic.has(k)) titlesPerPic.set(k, new Set());
    titlesPerPic.get(k)!.add(p.title.trim().toLowerCase());
  }
  for (const p of posts) {
    const k = picOf(p);
    // 2) Film posters and stills belong to the film studios, so cinema listings show as text only.
    const film = /\((?:film|movie)\)/i.test(p.title) || /\bcinema\b/i.test(String(itemRowMap.get(p.itemId ?? -1)?.place_name ?? ""));
    if (film || (k && (titlesPerPic.get(k)?.size ?? 0) >= 3)) p.coverImageUrl = null;
  }

  // Honest distance-first ranking:
  // Tier 0: Local within 25 mi (ascending distance; tie-breaker: ending soonest within 48h, then newest)
  // Tier 1: Local 25–60 mi (ascending distance; tie-breaker: newest)
  // Tier 2: UK-wide Online offers (ending soonest within 48h, then newest)
  // Tier 3: Distant local offers > 60 mi (ascending distance; tie-breaker: newest)
  // Sponsored/pinned items are never silently boosted without an explicit Paid badge.
  const tierOf = (p: FeedPost) => {
    if (!p.online && p.distanceMiles != null) {
      if (p.distanceMiles <= 25) return 0;
      if (p.distanceMiles <= 60) return 1;
      return 3;
    }
    return p.online ? 2 : 3;
  };
  const urgentLeft = (p: FeedPost) =>
    p.officialEndAt != null && p.officialEndAt > t && p.officialEndAt - t <= 48 * 3600 ? p.officialEndAt - t : Infinity;

  posts.sort((a, b) => {
    const ta = tierOf(a), tb = tierOf(b);
    if (ta !== tb) return ta - tb;
    if (ta === 0 || ta === 1 || ta === 3) {
      const da = a.distanceMiles ?? 1e9, db = b.distanceMiles ?? 1e9;
      if (da !== db) return da - db;
    }
    const ua = urgentLeft(a), ub = urgentLeft(b);
    if (ua !== ub) return ua - ub;
    if (a.kind !== b.kind) return a.kind === "business" ? -1 : 1;
    return b.postedAt - a.postedAt;
  });

  // The same curated offer can be saved twice with a slightly different venue name ("Brighton Dome" and "Brighton Dome Brighton").
  // Keep the first (best ranked) copy. Open-data sessions are left alone: the same title at another time is a different session.
  const seenOffer = new Set<string>();
  const deduped: FeedPost[] = [];
  for (const p of posts) {
    const src = p.kind === "curated" && p.itemId != null ? String(itemRowMap.get(p.itemId)?.source ?? "") : "";
    if ((src === "curated" || src === "manual") && p.imageDomain) {
      // same title, same website, within about 1 km: the same offer saved twice (online offers have no place, so only the title and site count)
      const place = p.online ? "online" : `${p.lat.toFixed(2)},${p.lng.toFixed(2)}`;
      const key = p.title.trim().toLowerCase().replace(/\s+/g, " ") + "|" + p.imageDomain + "|" + place;
      if (seenOffer.has(key)) continue;
      seenOffer.add(key);
    }
    deduped.push(p);
  }
  posts.length = 0;
  posts.push(...deduped);

  // Counts before category/pureFree filters
  const byCat: Record<string, number> = {};
  let pureFreeCount = 0;
  for (const p of posts) {
    byCat[p.category] = (byCat[p.category] ?? 0) + 1;
    if (p.pureFree) pureFreeCount++;
  }

  const allFiltered = posts
    .filter(p => (catFilter === "all" || p.category === catFilter) && (!pureFreeOnly || p.pureFree));
  const totalFiltered = allFiltered.length;
  const filtered = allFiltered.slice(offset, offset + limit);
  const hasMore = offset + filtered.length < totalFiltered;

  // Non-blocking warm-up for the top unchecked VISIBLE ranked Feed cards so og:image renders immediately.
  if (ctx) {
    const unchecked = filtered
      .filter(p => p.kind === "curated" && p.itemId != null && !p.coverImageUrl)
      .map(p => itemRowMap.get(p.itemId!))
      .filter((r): r is Record<string, any> => !!r && !r.og_checked_at && !!(r.source_url || r.website))
      .slice(0, 10)
      .map(r => ({ id: Number(r.id), source_url: r.source_url ? String(r.source_url) : null, website: r.website ? String(r.website) : null }));
    if (unchecked.length > 0) {
      ctx.waitUntil(warmOgForItems(env, unchecked, 8).catch(() => {}));
    }
  }

  // Attach anonymous votes & approved comment counts
  if (filtered.length > 0) {
    const keys = filtered.map(p => p.postKey);
    const ph = keys.map(() => "?").join(",");
    const [voteRows, myRows, cmtRows] = await Promise.all([
      env.DB.prepare(`SELECT post_key, SUM(v=1) AS up, SUM(v=-1) AS down FROM feed_votes WHERE post_key IN (${ph}) GROUP BY post_key`).bind(...keys).all<{ post_key: string; up: number; down: number }>(),
      deviceId
        ? env.DB.prepare(`SELECT post_key, v FROM feed_votes WHERE device_id=? AND post_key IN (${ph})`).bind(deviceId, ...keys).all<{ post_key: string; v: number }>()
        : Promise.resolve({ results: [] as { post_key: string; v: number }[] }),
      env.DB.prepare(`SELECT post_key, COUNT(*) AS n FROM feed_comments WHERE status='approved' AND hidden=0 AND post_key IN (${ph}) GROUP BY post_key`).bind(...keys).all<{ post_key: string; n: number }>(),
    ]);
    const vMap = new Map(voteRows.results.map(r => [r.post_key, { up: Number(r.up || 0), down: Number(r.down || 0) }]));
    const mMap = new Map(myRows.results.map(r => [r.post_key, (r.v === 1 ? 1 : r.v === -1 ? -1 : 0) as 0 | 1 | -1]));
    const cMap = new Map(cmtRows.results.map(r => [r.post_key, Number(r.n || 0)]));
    for (const p of filtered) {
      const v = vMap.get(p.postKey);
      if (v) { p.up = v.up; p.down = v.down; }
      p.mine = mMap.get(p.postKey) ?? 0;
      p.commentsCount = cMap.get(p.postKey) ?? 0;
    }
  }

  return json({
    posts: filtered,
    totalFiltered,
    hasMore,
    offset,
    counts: { total: posts.length, pureFree: pureFreeCount, byCat },
  });
}

/* ---------- POST /api/feed/vote (anonymous, no account/IP) ---------- */
export async function voteFeed(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  if (!b) return json({ error: "Invalid JSON." }, 400);
  const postKey = String(b.postKey ?? "").trim();
  const deviceId = String(b.deviceId ?? "").trim().slice(0, 64);
  const v = Number(b.v);
  if (!/^(biz|item):\d+$/.test(postKey) || deviceId.length < 4 || (v !== 1 && v !== -1)) {
    return json({ error: "Invalid vote." }, 400);
  }
  const had = await env.DB.prepare("SELECT v FROM feed_votes WHERE post_key=? AND device_id=?").bind(postKey, deviceId).first<{ v: number }>();
  if (had?.v === v) {
    await env.DB.prepare("DELETE FROM feed_votes WHERE post_key=? AND device_id=?").bind(postKey, deviceId).run();
  } else {
    await env.DB.prepare("INSERT INTO feed_votes (post_key,device_id,v,created_at) VALUES (?,?,?,?) ON CONFLICT(post_key,device_id) DO UPDATE SET v=excluded.v, created_at=excluded.created_at")
      .bind(postKey, deviceId, v, now()).run();
  }
  const c = await env.DB.prepare("SELECT SUM(v=1) AS up, SUM(v=-1) AS down FROM feed_votes WHERE post_key=?").bind(postKey).first<{ up: number | null; down: number | null }>();
  return json({ ok: true, up: Number(c?.up ?? 0), down: Number(c?.down ?? 0), mine: had?.v === v ? 0 : v });
}

/* ---------- The weekly question in one tap: four answers written by us, one per device, changeable ---------- */
async function pollCounts(env: Env, week: string): Promise<number[]> {
  const rows = (await env.DB.prepare("SELECT v, COUNT(*) AS n FROM feed_votes WHERE post_key=? GROUP BY v").bind(`poll:${week}`).all<{ v: number; n: number }>()).results ?? [];
  return [1, 2, 3, 4].map(v => rows.find(r => Number(r.v) === v)?.n ?? 0);
}
export async function answerPoll(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req), v = Number(b?.v), deviceId = String(b?.deviceId ?? "").trim(), week = weekKey(now());
  if (![1, 2, 3, 4].includes(v) || deviceId.length < 4 || deviceId.length > 64 || String(b?.week) !== week) return json({ error: "This question has closed." }, 400);
  await env.DB.prepare("INSERT INTO feed_votes (post_key,device_id,v,created_at) VALUES (?,?,?,?) ON CONFLICT(post_key,device_id) DO UPDATE SET v=excluded.v, created_at=excluded.created_at").bind(`poll:${week}`, deviceId, v, now()).run();
  return json({ ok: true, poll: await pollCounts(env, week) });
}

/* ---------- GET /api/feed/talk: how many approved comments each post has ---------- */
export async function feedTalk(env: Env): Promise<Response> {
  const rows = (await env.DB.prepare("SELECT post_key AS k, COUNT(*) AS n FROM feed_comments WHERE status='approved' AND hidden=0 GROUP BY post_key ORDER BY MAX(created_at) DESC LIMIT 500").all<{ k: string; n: number }>()).results ?? [];
  return new Response(JSON.stringify({ talk: Object.fromEntries(rows.map(r => [r.k, r.n])), poll: await pollCounts(env, weekKey(now())) }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=30" } });
}

/* ---------- GET /api/feed/comments ---------- */
export async function listFeedComments(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const postKey = String(url.searchParams.get("postKey") ?? "").trim();
  if (!KEY.test(postKey)) return json({ comments: [] });
  const rows = (await env.DB.prepare(
    "SELECT id, post_key AS postKey, body, nick, created_at AS createdAt FROM feed_comments WHERE post_key=? AND status='approved' AND hidden=0 ORDER BY created_at DESC LIMIT 50"
  ).bind(postKey).all()).results;
  return json({ comments: rows });
}

/* ---------- POST /api/feed/comments (anonymous, moderated) ---------- */
export async function postFeedComment(req: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
  const b = await readJson(req);
  if (!b) return json({ error: "Invalid JSON." }, 400);
  const postKey = String(b.postKey ?? "").trim();
  const deviceId = String(b.deviceId ?? "").trim().slice(0, 64);
  const body = String(b.body ?? "").replace(/\s+/g, " ").trim();
  const nick = String(b.nick ?? "").replace(/\s+/g, " ").trim().slice(0, 24);
  if (!KEY.test(postKey) || deviceId.length < 4) return json({ error: "Invalid request." }, 400);
  if (body.length < 3 || body.length > 400) return json({ error: "Comment must be 3 to 400 characters." }, 400);
  if (/https?:|www\.|\w\.(com|co\.uk|net|org|io)\b|@\w|\+?\d[\d ]{8,}\d/i.test(`${body} ${nick}`)) {
    return json({ error: "No links, emails, or phone numbers in comments." }, 400);
  }
  if (/\b(fuck|shit|cunt|bastard|bitch|wank|nigg|paki|slut|whore|retard)/i.test(`${body} ${nick}`)) {
    return json({ error: "Please keep comments friendly." }, 400);
  }
  const t = now();
  const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM feed_comments WHERE device_id=? AND created_at>?").bind(deviceId, t - DAY).first<{ n: number }>();
  if ((recent?.n ?? 0) >= 5) return json({ error: "Limit reached: max 5 comments per 24 hours." }, 429);

  const res = await env.DB.prepare(
    "INSERT INTO feed_comments (post_key, body, nick, device_id, status, hidden, created_at) VALUES (?,?,?,?,'pending',0,?)"
  ).bind(postKey, body, nick, deviceId, t).run();
  // A waiting comment is told to the office phone, so an answer does not sit for a day. No text of the comment is sent.
  ctx?.waitUntil(pushAdmin(env, "Komentar baru", "Ada yang menulis di Feed. Buka Office untuk menyetujuinya.").catch(() => { /* the list still shows it */ }));
  return json({ ok: true, id: res.meta.last_row_id, status: "pending", note: "Thank you. We read every comment before it shows, usually within a day." }, 201);
}

/* ---------- POST /api/feed/comment/report (3 reports/24h => auto-hide) ---------- */
export async function reportFeedComment(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  if (!b) return json({ error: "Invalid JSON." }, 400);
  const commentId = Number(b.commentId ?? 0);
  const deviceId = String(b.deviceId ?? "").trim().slice(0, 64);
  if (!commentId || deviceId.length < 4) return json({ error: "Invalid report." }, 400);
  const t = now();
  await env.DB.prepare("INSERT OR IGNORE INTO feed_comment_reports (comment_id, device_id, created_at) VALUES (?,?,?)")
    .bind(commentId, deviceId, t).run();
  const c = await env.DB.prepare("SELECT COUNT(*) AS n FROM feed_comment_reports WHERE comment_id=? AND created_at>?")
    .bind(commentId, t - DAY).first<{ n: number }>();
  const hidden = (c?.n ?? 0) >= 3;
  if (hidden) {
    await env.DB.prepare("UPDATE feed_comments SET hidden=1 WHERE id=?").bind(commentId).run();
  }
  return json({ ok: true, reports24h: Number(c?.n ?? 0), hidden });
}

/* ---------- Admin: Moderate feed comments ---------- */
export async function listFeedCommentModeration(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const st = url.searchParams.get("status") ?? "pending";
  const allowed = ["pending", "approved", "rejected"];
  const status = allowed.includes(st) ? st : "pending";
  const rows = (await env.DB.prepare(
    "SELECT id, post_key AS postKey, body, nick, status, hidden, created_at AS createdAt FROM feed_comments WHERE status=? ORDER BY created_at ASC LIMIT 100"
  ).bind(status).all()).results;
  return json({ comments: rows });
}

export async function reviewFeedComment(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  if (!b) return json({ error: "Invalid JSON." }, 400);
  const id = Number(b.id ?? 0);
  const action = String(b.action ?? "");
  if (!id || !["approve", "reject", "hide"].includes(action)) return json({ error: "Invalid action." }, 400);
  if (action === "approve") {
    await env.DB.prepare("UPDATE feed_comments SET status='approved', hidden=0 WHERE id=?").bind(id).run();
  } else if (action === "reject") {
    await env.DB.prepare("UPDATE feed_comments SET status='rejected', hidden=1 WHERE id=?").bind(id).run();
  } else {
    await env.DB.prepare("UPDATE feed_comments SET hidden=1 WHERE id=?").bind(id).run();
  }
  return json({ ok: true });
}

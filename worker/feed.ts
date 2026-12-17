import type { Env } from "./index";
import { miles, now } from "./index";
import { readJson } from "./auth";
import { cat6Of, isCat6, isFamilyItem } from "../src/categories";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const DAY = 86400;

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

/* ---------- Fetch ONLY og:image from a business website at moderation approval time ---------- */
export async function fetchOgImage(rawUrl: string): Promise<string | null> {
  try {
    const base = new URL(rawUrl);
    if (base.protocol !== "https:") return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    const res = await fetch(base.toString(), {
      method: "GET",
      redirect: "follow",
      signal: ctrl.signal,
      headers: { "user-agent": "Radar4LifeBot/1.0 (+https://radar4life.com)", accept: "text/html" },
    }).finally(() => clearTimeout(timer));
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") ?? "";
    if (!ct.includes("text/html")) return null;
    const reader = res.body?.getReader();
    if (!reader) return null;
    let html = "";
    const dec = new TextDecoder();
    while (html.length < 65536) {
      const { value, done } = await reader.read();
      if (done) break;
      html += dec.decode(value, { stream: true });
      if (html.includes("</head>")) break;
    }
    reader.cancel().catch(() => {});
    const m = /<meta[^>]+(?:property|name)=["']og:image["'][^>]+content=["']([^"']+)["']/i.exec(html)
      ?? /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image["']/i.exec(html);
    if (!m?.[1]) return null;
    const imgUrl = new URL(m[1].trim(), base);
    if (imgUrl.protocol !== "https:") return null;
    if (/\.svg(\?|$)/i.test(imgUrl.pathname)) return null;
    return imgUrl.toString().slice(0, 500);
  } catch {
    return null;
  }
}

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

function buildCuratedSummary(r: { title: string; place_name: string; value_label: string; online: number; postcode: string; source: string; category: string }): string {
  const where = r.online ? "Available online across the UK" : `Available at ${r.place_name}${r.postcode && r.postcode !== "-" ? ` (${r.postcode})` : ""}`;
  const val = r.value_label ? `Offer: ${r.value_label}. ` : "";
  const how = r.source === "curated" || r.source === "manual" ? "Checked directly by Radar4Life." : "Synced from official public feed.";
  return `${val}${where}. ${how}`;
}

/* ---------- GET /api/feed ---------- */
export async function getFeed(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const lat = parseFloat(url.searchParams.get("lat") ?? "");
  const lng = parseFloat(url.searchParams.get("lng") ?? "");
  const hasLoc = Number.isFinite(lat) && Number.isFinite(lng);
  const catFilter = url.searchParams.get("cat") ?? "all";
  const pureFreeOnly = url.searchParams.get("free") === "1";
  const deviceId = (url.searchParams.get("d") ?? "").trim().slice(0, 64);
  const limit = Math.min(80, Math.max(10, parseInt(url.searchParams.get("limit") ?? "40", 10) || 40));
  const t = now();

  // 1) Approved, non-expired business posts
  const bizRows = (await env.DB.prepare(
    `SELECT id, item_id, business_name, category, family_tag, title, value_label, conditions, spend_required, effective_type,
            start_at, end_at, is_online, postcode, lat, lng, url, cover_image_url, human_verified_at, created_at
     FROM business_posts
     WHERE status='approved' AND end_at>?
     ORDER BY created_at DESC LIMIT 60`
  ).bind(t).all<Record<string, any>>()).results;

  // 2) Verified curated & official feed items across all UK cities (seeds feed so it is never empty)
  const itemRows = (await env.DB.prepare(
    `SELECT i.id, i.type, i.category, i.title, i.place_name, i.postcode, i.lat, i.lng,
            i.start_at, i.end_at, i.official_end_at, i.value_label, i.source, i.source_url,
            i.website, i.checked_at, i.created_at, i.sponsored, i.online
     FROM items i
     WHERE i.hidden=0 AND i.end_at>? AND i.start_at<=?
       AND i.source IN ('curated','manual','openactive','ticketmaster','awin','tickts')
       AND (SELECT COUNT(*) FROM reports r WHERE r.item_id=i.id) < 3
     ORDER BY CASE i.source WHEN 'curated' THEN 0 WHEN 'manual' THEN 1 ELSE 2 END, i.checked_at DESC
     LIMIT 160`
  ).bind(t, t).all<Record<string, any>>()).results;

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
      coverImageUrl: b.cover_image_url ? String(b.cover_image_url) : null,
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
    const cat6 = cat6Of({ category: String(r.category), source: String(r.source), type: String(r.type), online: !!r.online });
    const officialEnd = r.official_end_at != null ? Number(r.official_end_at) : (r.source === "curated" || r.source === "manual" ? null : Number(r.end_at));
    const sourceLabel = r.source === "curated" || r.source === "manual" ? "Checked by us" : "Official feed";
    const site = r.website ? String(r.website) : (r.source_url && !/openstreetmap\.org/.test(String(r.source_url)) ? String(r.source_url) : null);
    posts.push({
      postKey: `item:${r.id}`,
      itemId: Number(r.id),
      kind: "curated",
      source: String(r.source),
      sourceLabel,
      author: String(r.place_name),
      title: String(r.title),
      summary: buildCuratedSummary({
        title: String(r.title),
        place_name: String(r.place_name),
        value_label: String(r.value_label ?? ""),
        online: Number(r.online),
        postcode: String(r.postcode ?? "-"),
        source: String(r.source),
        category: String(r.category),
      }),
      category: cat6,
      family: isFamilyItem({ category: String(r.category), title: String(r.title), valueLabel: String(r.value_label ?? "") }),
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
      coverImageUrl: null, // Curated cards use local category covers in UI, never scraped/Google photos
      sponsored: !!r.sponsored,
      affiliate: String(r.source) === "awin",
      up: 0,
      down: 0,
      mine: 0,
      commentsCount: 0,
    });
  }

  // Honest ranking: nearby + fresh + ending soon (no fake boosts)
  const rankScore = (p: FeedPost) => {
    let s = 0;
    if (p.kind === "business") s += 2.5;
    if (p.distanceMiles != null) s += p.distanceMiles <= 5 ? 5 : p.distanceMiles <= 15 ? 3.2 : p.distanceMiles <= 40 ? 1.5 : 0.2;
    else if (p.online) s += 1.2;
    const ageHours = Math.max(0, (t - p.postedAt) / 3600);
    s += ageHours < 6 ? 3 : ageHours < 24 ? 2 : ageHours < 72 ? 1 : 0;
    if (p.officialEndAt != null) {
      const leftH = (p.officialEndAt - t) / 3600;
      if (leftH > 0 && leftH <= 24) s += 3.5;
      else if (leftH > 24 && leftH <= 72) s += 1.5;
    }
    if (p.pureFree) s += 0.6;
    return s;
  };
  posts.sort((a, b) => rankScore(b) - rankScore(a) || b.postedAt - a.postedAt);

  // Counts before category/pureFree filters
  const byCat: Record<string, number> = {};
  let pureFreeCount = 0;
  for (const p of posts) {
    byCat[p.category] = (byCat[p.category] ?? 0) + 1;
    if (p.pureFree) pureFreeCount++;
  }

  const filtered = posts
    .filter(p => (catFilter === "all" || p.category === catFilter) && (!pureFreeOnly || p.pureFree))
    .slice(0, limit);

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

/* ---------- GET /api/feed/comments ---------- */
export async function listFeedComments(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const postKey = String(url.searchParams.get("postKey") ?? "").trim();
  if (!/^(biz|item):\d+$/.test(postKey)) return json({ comments: [] });
  const rows = (await env.DB.prepare(
    "SELECT id, post_key AS postKey, body, nick, created_at AS createdAt FROM feed_comments WHERE post_key=? AND status='approved' AND hidden=0 ORDER BY created_at DESC LIMIT 50"
  ).bind(postKey).all()).results;
  return json({ comments: rows });
}

/* ---------- POST /api/feed/comments (anonymous, moderated) ---------- */
export async function postFeedComment(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  if (!b) return json({ error: "Invalid JSON." }, 400);
  const postKey = String(b.postKey ?? "").trim();
  const deviceId = String(b.deviceId ?? "").trim().slice(0, 64);
  const body = String(b.body ?? "").replace(/\s+/g, " ").trim();
  const nick = String(b.nick ?? "").replace(/\s+/g, " ").trim().slice(0, 24);
  if (!/^(biz|item):\d+$/.test(postKey) || deviceId.length < 4) return json({ error: "Invalid request." }, 400);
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
  return json({ ok: true, id: res.meta.last_row_id, status: "pending", note: "Submitted for moderation (reviewed within 1 working day)." }, 201);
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

import type { Env } from "./index";
import { now } from "./index";

export const OG_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS og_cache (url TEXT PRIMARY KEY, image_url TEXT, checked_at INTEGER NOT NULL)`,
];

export const OG_MIGRATIONS = [
  `ALTER TABLE items ADD COLUMN og_image_url TEXT`,
  `ALTER TABLE items ADD COLUMN og_checked_at INTEGER`,
];

const HIT_TTL = 30 * 86400; // 30 days for successful og:image URLs
const MISS_TTL = 7 * 86400; // 7 days for negative misses so we never hammer a site

// Blocklist: never fetch Google photos or OpenStreetMap data pages as og:image
const BLOCKED_HOST_RE = /(?:^|\.)(?:openstreetmap\.org|google\.[a-z.]+|googleusercontent\.com|gstatic\.com|ggpht\.com|googleapis\.com)$/i;

export function domainOf(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const host = u.hostname.replace(/^www\./i, "").toLowerCase();
    return BLOCKED_HOST_RE.test(host) ? null : host;
  } catch {
    return null;
  }
}

export function cleanHttpsUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== "https:") return null;
    if (BLOCKED_HOST_RE.test(u.hostname)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

function originUrlOf(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:" || BLOCKED_HOST_RE.test(u.hostname)) return null;
    return `${u.origin}/`;
  } catch {
    return null;
  }
}

/* ---------- Fetch ONLY og:image / twitter:image from <head> (max 64KB, 3s timeout, never copy body content) ---------- */
export async function fetchOgImage(rawUrl: string): Promise<string | null> {
  const safe = cleanHttpsUrl(rawUrl);
  if (!safe) return null;
  try {
    const base = new URL(safe);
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

    const patterns = [
      /<meta[^>]+(?:property|name)=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image(?::secure_url)?["']/i,
      /<meta[^>]+(?:property|name)=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']twitter:image(?::src)?["']/i,
    ];
    let rawImg: string | null = null;
    for (const re of patterns) {
      const m = re.exec(html);
      if (m?.[1]) { rawImg = m[1].trim(); break; }
    }
    if (!rawImg) return null;
    const decoded = rawImg.replace(/&amp;/gi, "&").replace(/&#38;/g, "&");
    const imgUrl = new URL(decoded, res.url || base);
    if (imgUrl.protocol !== "https:") return null;
    if (BLOCKED_HOST_RE.test(imgUrl.hostname)) return null;
    if (/\.(?:svg|ico)(\?|$)/i.test(imgUrl.pathname)) return null;
    return imgUrl.toString().slice(0, 500);
  } catch {
    return null;
  }
}

/* ---------- Cached lookup: official offer page first, then main website root (per-domain cache) ---------- */
export async function resolveOgImageCached(
  env: Env,
  sourceUrl: string | null | undefined,
  website: string | null | undefined,
  allowNetwork = true,
): Promise<{ imageUrl: string | null; fromCache: boolean; checked: boolean }> {
  const candidates: string[] = [];
  const add = (u: string | null) => { if (u && !candidates.includes(u)) candidates.push(u); };
  const s = cleanHttpsUrl(sourceUrl);
  const w = cleanHttpsUrl(website);
  add(s);
  add(w);
  if (w) add(originUrlOf(w));
  else if (s) add(originUrlOf(s));

  if (candidates.length === 0) return { imageUrl: null, fromCache: true, checked: true };

  const t = now();
  let fetchedNetwork = false;
  let allCached = true;
  for (const cand of candidates) {
    const cached = await env.DB.prepare("SELECT image_url, checked_at FROM og_cache WHERE url=?").bind(cand).first<{ image_url: string | null; checked_at: number }>();
    if (cached) {
      const ttl = cached.image_url ? HIT_TTL : MISS_TTL;
      if (t - cached.checked_at < ttl) {
        if (cached.image_url) return { imageUrl: cached.image_url, fromCache: !fetchedNetwork, checked: true };
        continue; // cached negative miss: try next candidate (e.g. main website)
      }
    }
    if (!allowNetwork) { allCached = false; continue; }
    fetchedNetwork = true;
    const found = await fetchOgImage(cand);
    await env.DB.prepare("INSERT OR REPLACE INTO og_cache (url, image_url, checked_at) VALUES (?,?,?)")
      .bind(cand, found, t).run();
    if (found) return { imageUrl: found, fromCache: false, checked: true };
  }
  return { imageUrl: null, fromCache: !fetchedNetwork, checked: allowNetwork || allCached };
}

/* ---------- Instant warm-up helper for newly imported or top Feed items ---------- */
export async function warmOgForItems(
  env: Env,
  rows: { id: number; source_url: string | null; website: string | null }[],
  maxNetwork = 8,
): Promise<{ checked: number; found: number }> {
  const t = now();
  let netUsed = 0, checked = 0, found = 0;
  for (const r of rows) {
    const res = await resolveOgImageCached(env, r.source_url, r.website, netUsed < maxNetwork);
    if (!res.checked) continue;
    await env.DB.prepare("UPDATE items SET og_image_url=?, og_checked_at=? WHERE id=?")
      .bind(res.imageUrl, t, r.id).run();
    checked++;
    if (res.imageUrl) found++;
    if (!res.fromCache) {
      netUsed++;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
  return { checked, found };
}

/* ---------- Gradual, rate-limited backfill (prioritizing Feed & newest items first) ---------- */
export async function backfillOgImages(env: Env, limit = 30): Promise<{ checked: number; found: number; examples: { id: number; title: string; domain: string | null; ogImageUrl: string }[] }> {
  const t = now();
  const cap = Math.min(50, Math.max(1, limit));
  const rows = (await env.DB.prepare(
    `SELECT id, title, source_url, website
     FROM items
     WHERE hidden=0 AND end_at>? AND og_checked_at IS NULL
       AND (source_url IS NOT NULL OR website IS NOT NULL)
     ORDER BY CASE source
       WHEN 'business' THEN 0
       WHEN 'curated' THEN 1
       WHEN 'manual' THEN 2
       WHEN 'community' THEN 3
       WHEN 'openactive' THEN 4
       WHEN 'ticketmaster' THEN 5
       WHEN 'awin' THEN 6
       WHEN 'tickts' THEN 7
       ELSE 8
     END, created_at DESC, checked_at DESC
     LIMIT ?`
  ).bind(t, cap).all<{ id: number; title: string; source_url: string | null; website: string | null }>()).results;

  let checked = 0;
  let found = 0;
  const examples: { id: number; title: string; domain: string | null; ogImageUrl: string }[] = [];

  for (const r of rows) {
    const res = await resolveOgImageCached(env, r.source_url, r.website, true);
    await env.DB.prepare("UPDATE items SET og_image_url=?, og_checked_at=? WHERE id=?")
      .bind(res.imageUrl, t, r.id).run();
    checked++;
    if (res.imageUrl) {
      found++;
      if (examples.length < 6) {
        examples.push({ id: r.id, title: r.title, domain: domainOf(r.source_url || r.website), ogImageUrl: res.imageUrl });
      }
    }
    if (!res.fromCache) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
  return { checked, found, examples };
}

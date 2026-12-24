// Shop logos for offers that have no photo. The icon is the one the shop itself publishes for home screens (apple-touch-icon),
// found once per shop domain, cached, and shown from our own address (visitors never contact the shop). Shown only to say
// whose offer it is. A domain on the image blocklist is never shown.
import { CHAINS } from "./chains";
import type { Env } from "./index";
import { fetchImageSafely, hostIsBlocked, loadBlocked } from "./imgproxy";

const now = () => Math.floor(Date.now() / 1000);
function domainOf(u: string | null | undefined): string | null {
  if (!u) return null;
  try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch { return null; }
}

export const BRAND_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS brand_logo (domain TEXT PRIMARY KEY, icon_url TEXT, checked_at INTEGER NOT NULL)`,
];
const HIT_TTL = 30 * 86400;
const MISS_TTL = 7 * 86400;
const UA = "Radar4Life-ImagePreview/1.0 (+https://radar4life.com; hello@radar4life.com)";
export const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;

/** The shop's domain for an offer, or null. */
export function brandDomain(sourceUrl: string | null | undefined, website?: string | null): string | null {
  const d = domainOf(website || sourceUrl);
  return d && DOMAIN_RE.test(d) && !/(?:^|\.)(?:openstreetmap|wikipedia|wikimedia)\.org$/.test(d) ? d : null;
}

/** The largest apple-touch-icon in a page head (60 to 1024 px, or no size given). Pure. */
export function pickTouchIcon(html: string, base: string): string | null {
  const best: { href: string; px: number }[] = [];
  for (const m of html.slice(0, 200_000).matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0];
    const touch = /\brel\s*=\s*["']?[^"'>]*apple-touch-icon/i.test(tag), size = Number(/\bsizes\s*=\s*["']?(\d+)x\d+/i.exec(tag)?.[1] ?? 0);
    // Many restaurants have no touch icon but do name a large PNG as their ordinary icon (24 December 2026).
    if (!touch && !(/\brel\s*=\s*["']?(?:shortcut )?icon\b/i.test(tag) && size >= 96 && /\.png\b|image\/png/i.test(tag))) continue;
    const href = /\bhref\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (!href) continue;
    const px = Number(/\bsizes\s*=\s*["']?(\d+)x\d+/i.exec(tag)?.[1] ?? 180);
    if (px < 60 || px > 1024) continue;
    try { const u = new URL(href.replace(/&amp;/g, "&"), base); if (u.protocol === "https:") best.push({ href: u.toString(), px }); } catch { /* bad link */ }
  }
  best.sort((a, b) => b.px - a.px);
  return best[0]?.href ?? null;
}

async function findIcon(domain: string): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(`https://${domain}/`, { headers: { "user-agent": UA, accept: "text/html" }, signal: ctrl.signal, redirect: "follow" });
    if (r.ok && (r.headers.get("content-type") || "").includes("html")) {
      const icon = pickTouchIcon(await r.text(), r.url || `https://${domain}/`);
      if (icon) return icon;
    }
  } catch { /* fall through to the default address */ } finally { clearTimeout(timer); }
  return `https://${domain}/apple-touch-icon.png`; // many shops serve it without a link tag; the image check decides
}

/** Looks up at most `limit` shop domains whose offers have no photo. Each domain is looked up once a week or a month. */
export async function backfillBrandLogos(env: Env, limit = 4): Promise<number> {
  const t = now();
  const rows = (await env.DB.prepare(
    `SELECT DISTINCT COALESCE(NULLIF(website,''), source_url) AS u FROM items
     WHERE hidden=0 AND end_at>? AND source IN ('curated','manual','awin') AND COALESCE(NULLIF(website,''), source_url) IS NOT NULL
       AND NULLIF(og_image_url,'') IS NULL AND NULLIF(image_url,'') IS NULL`
  ).bind(t).all<{ u: string }>()).results ?? [];
  const domains = [...new Set([...CHAINS.map(c => brandDomain(c.site)), ...rows.map(r => brandDomain(r.u))].filter((d): d is string => !!d))];
  if (!domains.length) return 0;
  const seen = new Map((await env.DB.prepare("SELECT domain, icon_url, checked_at FROM brand_logo").all<{ domain: string; icon_url: string | null; checked_at: number }>()).results?.map(r => [r.domain, r]) ?? []);
  const todo = domains.filter(d => { const c = seen.get(d); return !c || t - c.checked_at > (c.icon_url && c.icon_url !== `https://${d}/apple-touch-icon.png` ? HIT_TTL : MISS_TTL); }).slice(0, limit);
  let n = 0;
  for (const d of todo) {
    const icon = await findIcon(d);
    await env.DB.prepare("INSERT OR REPLACE INTO brand_logo (domain, icon_url, checked_at) VALUES (?,?,?)").bind(d, icon, t).run();
    n++;
  }
  return n;
}

const nf = (ttl: number) => new Response(null, { status: 404, headers: { "cache-control": `public, max-age=${ttl}`, "x-content-type-options": "nosniff" } });

/** GET /api/brand/<domain>: the cached shop icon, from our own address. */
export async function serveBrand(req: Request, env: Env, ctx: ExecutionContext, rawDomain: string): Promise<Response> {
  const domain = rawDomain.toLowerCase();
  if (!DOMAIN_RE.test(domain) || domain.length > 100) return nf(3600);
  const cache = (caches as unknown as { default: Cache }).default;
  const key = new Request(`${new URL(req.url).origin}/api/brand/${domain}`);
  const blocked = await loadBlocked(env).catch(() => new Set<string>());
  if (hostIsBlocked(domain, blocked)) return nf(3600);
  const hit = await cache.match(key);
  if (hit) return hit;
  const row = await env.DB.prepare("SELECT icon_url FROM brand_logo WHERE domain=?").bind(domain).first<{ icon_url: string | null }>();
  if (!row?.icon_url) { const r = nf(600); ctx.waitUntil(cache.put(key, r.clone())); return r; }
  const got = await fetchImageSafely(row.icon_url, h => hostIsBlocked(h, blocked), fetch, { logo: true });
  if (!got.ok) { const r = nf(got.why === "limited" || got.why === "denied" ? 3600 : 86400); ctx.waitUntil(cache.put(key, r.clone())); return r; }
  const res = new Response(got.bytes as unknown as BodyInit, { headers: {
    "content-type": got.mime, "cache-control": "public, max-age=604800", "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'; sandbox", "cross-origin-resource-policy": "same-origin", "content-disposition": "inline" } });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

import type { Env } from "./index";

/*
 * Image proxy for Feed photos: GET /api/img/<i|b><id>
 *
 * Why: the browser must never talk to a business website (that would show the visitor's IP to it),
 * so the CSP stays strict ('self' only) and our Worker fetches the og:image instead.
 *
 * Safety rules:
 *  - No URL comes from the visitor. The id points at a URL already stored in our own database.
 *  - https on port 443 only, a real DNS name only (no IP literals, no localhost or internal names).
 *  - Redirects are followed by hand, at most 2, and every hop is validated again.
 *  - Max 1.5 MB, 4 s in total. Only jpeg, png, webp, avif and gif, checked by the file's first bytes. Never SVG.
 *  - No Referer, no cookies and no visitor headers go to the origin. Honest User-Agent.
 *  - 403 and 429 are not retried for hours. Failures answer 404 and the post shows as text.
 *  - Nothing about the visitor is logged. Nothing is stored in the database or R2, only the edge cache.
 */

export const IMG_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS img_blocklist (domain TEXT PRIMARY KEY, reason TEXT, created_at INTEGER NOT NULL)`,
];

export const IMG_MAX_BYTES = 1_500_000;
export const IMG_TIMEOUT_MS = 4000;
export const IMG_MAX_REDIRECTS = 2;
const OK_TTL = 86400; // 1 day, browser and edge
const UA = "Radar4Life-ImagePreview/1.0 (+https://radar4life.com; hello@radar4life.com)";

const unescapeAmp = (u: string) => u.replace(/&amp;/gi, "&").replace(/&#38;/g, "&");

/** Short stable tag of the stored URL, so a changed og:image gets a new address in the browser. Not a security check. */
export function imgVersion(url: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < url.length; i++) { h ^= url.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

/** The address the Feed gives to the browser. Only our own origin. */
export function imgProxyPath(kind: "i" | "b", id: number, storedUrl: string): string {
  return `/api/img/${kind}${id}?v=${imgVersion(unescapeAmp(storedUrl))}`;
}

const BAD_SUFFIX = /\.(?:localhost|local|internal|lan|home|corp|intranet|private|test|invalid|example|onion|arpa)$/;

/** Returns a safe https URL or null. Pure, no network. */
export function validateImageUrl(raw: string | null | undefined): URL | null {
  if (!raw || raw.length > 2000) return null;
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== "https:") return null;
  if (u.username || u.password) return null;
  if (u.port !== "" && u.port !== "443") return null;
  let host = u.hostname.toLowerCase();
  if (host.endsWith(".")) host = host.slice(0, -1);
  if (!host || host.length > 253) return null;
  if (host.includes(":") || host.startsWith("[")) return null; // IPv6 literal
  if (!host.includes(".")) return null; // single-label names like "localhost" or "intranet"
  if (/^[0-9.]+$/.test(host) || /^0x[0-9a-f.]+$/i.test(host)) return null; // IPv4 in any spelling
  if (BAD_SUFFIX.test(host)) return null;
  if (!/^(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/.test(host)) return null;
  return u;
}

/** Identify the image by its first bytes. SVG and everything else gives null. */
export function sniffImage(b: Uint8Array): string | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  if (b.length >= 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 && (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61) return "image/gif";
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  if (b.length >= 12 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) {
    const brand = String.fromCharCode(...b.slice(8, Math.min(b.length, 32)));
    if (/avif|avis/.test(brand)) return "image/avif";
  }
  return null;
}

export type FetchFail = "blocked" | "denied" | "limited" | "toobig" | "badtype" | "timeout" | "error";
export type FetchResult = { ok: true; bytes: Uint8Array; mime: string; host: string } | { ok: false; why: FetchFail };

async function readCapped(res: Response, max: number): Promise<Uint8Array | null> {
  if (!res.body) return null;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) { await reader.cancel().catch(() => {}); return null; }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

/** Fetch one image safely. `isBlocked` is checked for every hop. `fetchFn` is only replaced in tests. */
export async function fetchImageSafely(
  start: string,
  isBlocked: (host: string) => boolean | Promise<boolean>,
  fetchFn: typeof fetch = fetch,
): Promise<FetchResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), IMG_TIMEOUT_MS);
  try {
    let cur = validateImageUrl(start);
    for (let hop = 0; hop <= IMG_MAX_REDIRECTS; hop++) {
      if (!cur) return { ok: false, why: "blocked" };
      if (await isBlocked(cur.hostname.toLowerCase())) return { ok: false, why: "blocked" };
      const res = await fetchFn(cur.toString(), {
        method: "GET",
        redirect: "manual",
        signal: ctrl.signal,
        headers: { "user-agent": UA, accept: "image/avif,image/webp,image/jpeg,image/png,image/gif;q=0.8", "accept-language": "en-GB,en;q=0.8" },
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        await res.body?.cancel().catch(() => {});
        if (!loc || hop === IMG_MAX_REDIRECTS) return { ok: false, why: "error" };
        let next: URL;
        try { next = new URL(loc, cur); } catch { return { ok: false, why: "blocked" }; }
        cur = validateImageUrl(next.toString());
        continue;
      }
      if (res.status === 429) { await res.body?.cancel().catch(() => {}); return { ok: false, why: "limited" }; }
      if (res.status === 401 || res.status === 403) { await res.body?.cancel().catch(() => {}); return { ok: false, why: "denied" }; }
      if (!res.ok) { await res.body?.cancel().catch(() => {}); return { ok: false, why: "error" }; }
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (ct.includes("svg") || (ct && !ct.startsWith("image/") && !ct.startsWith("application/octet-stream") && !ct.startsWith("binary/"))) {
        await res.body?.cancel().catch(() => {});
        return { ok: false, why: "badtype" };
      }
      const len = Number(res.headers.get("content-length") || 0);
      if (len > IMG_MAX_BYTES) { await res.body?.cancel().catch(() => {}); return { ok: false, why: "toobig" }; }
      const bytes = await readCapped(res, IMG_MAX_BYTES);
      if (!bytes) return { ok: false, why: "toobig" };
      const mime = sniffImage(bytes);
      if (!mime) return { ok: false, why: "badtype" };
      return { ok: true, bytes, mime, host: cur.hostname.toLowerCase() };
    }
    return { ok: false, why: "error" };
  } catch (e) {
    return { ok: false, why: (e as { name?: string })?.name === "AbortError" ? "timeout" : "error" };
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- Blocklist (domain removal on request) ---------- */
let blockCache: { at: number; set: Set<string> } | null = null;

async function loadBlocked(env: Env): Promise<Set<string>> {
  const t = Date.now();
  if (blockCache && t - blockCache.at < 60_000) return blockCache.set;
  const rows = (await env.DB.prepare("SELECT domain FROM img_blocklist").all<{ domain: string }>()).results ?? [];
  blockCache = { at: t, set: new Set(rows.map(r => r.domain.toLowerCase())) };
  return blockCache.set;
}

export function hostIsBlocked(host: string, set: Set<string>): boolean {
  const parts = host.toLowerCase().split(".");
  for (let i = 0; i < parts.length - 1; i++) if (set.has(parts.slice(i).join("."))) return true;
  return false;
}

/** POST /api/admin/img-block  { domain, reason?, remove? }  (caller checks admin) */
export async function manageImgBlock(env: Env, b: { domain?: string; reason?: string; remove?: boolean } | null): Promise<Response> {
  const d = String(b?.domain ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  if (!/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(d)) return jsonRes({ error: "Bad domain" }, 400);
  if (b?.remove) await env.DB.prepare("DELETE FROM img_blocklist WHERE domain=?").bind(d).run();
  else await env.DB.prepare("INSERT OR REPLACE INTO img_blocklist (domain, reason, created_at) VALUES (?,?,?)").bind(d, String(b?.reason ?? "").slice(0, 200), Math.floor(Date.now() / 1000)).run();
  blockCache = null;
  return jsonRes({ ok: true, domain: d, removed: !!b?.remove });
}

const jsonRes = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/* ---------- GET /api/img/<i|b><id> ---------- */
const FAIL_TTL: Record<FetchFail, number> = { blocked: 3600, denied: 6 * 3600, limited: 6 * 3600, toobig: 86400, badtype: 86400, timeout: 900, error: 900 };

function notFound(ttl: number): Response {
  return new Response(null, { status: 404, headers: { "cache-control": `public, max-age=${ttl}`, "x-content-type-options": "nosniff" } });
}

function okResponse(bytes: Uint8Array, mime: string, host: string): Response {
  return new Response(bytes as unknown as BodyInit, {
    headers: {
      "content-type": mime,
      "cache-control": `public, max-age=${OK_TTL}`,
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      "cross-origin-resource-policy": "same-origin",
      "content-disposition": "inline",
      "x-img-host": host, // internal: lets us honour the blocklist on cache hits; removed before sending
    },
  });
}

function strip(res: Response): Response {
  const h = new Headers(res.headers);
  h.delete("x-img-host");
  return new Response(res.body, { status: res.status, headers: h });
}

export async function serveImage(req: Request, env: Env, ctx: ExecutionContext, rawId: string): Promise<Response> {
  const m = /^([ib])(\d{1,9})$/.exec(rawId);
  if (!m) return notFound(3600);
  const kind = m[1], id = Number(m[2]);
  // The cache key is the id only. The ?v= tag in the address helps browsers and can not be used to make us refetch.
  const cache = (caches as unknown as { default: Cache }).default;
  const key = new Request(`${new URL(req.url).origin}/api/img/${kind}${id}`);
  const blocked = await loadBlocked(env).catch(() => new Set<string>());

  const hit = await cache.match(key);
  if (hit) {
    const h = hit.headers.get("x-img-host");
    if (h && hostIsBlocked(h, blocked)) return notFound(3600);
    return strip(hit);
  }

  const row = kind === "i"
    ? await env.DB.prepare("SELECT og_image_url AS u FROM items WHERE id=? AND hidden=0").bind(id).first<{ u: string | null }>()
    : await env.DB.prepare("SELECT cover_image_url AS u FROM business_posts WHERE id=? AND status='approved'").bind(id).first<{ u: string | null }>();
  const stored = row?.u ? unescapeAmp(row.u) : null;
  if (!stored) { const nf = notFound(600); ctx.waitUntil(cache.put(key, nf.clone())); return nf; }

  const r = await fetchImageSafely(stored, host => hostIsBlocked(host, blocked));
  if (!r.ok) { const nf = notFound(FAIL_TTL[r.why]); ctx.waitUntil(cache.put(key, nf.clone())); return nf; }

  const res = okResponse(r.bytes, r.mime, r.host);
  ctx.waitUntil(cache.put(key, res.clone()));
  return strip(res);
}

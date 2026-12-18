// Run: node scripts/test-imgproxy.ts   (Node 22+, strips types itself)
import assert from "node:assert/strict";
import { validateImageUrl, sniffImage, fetchImageSafely, hostIsBlocked, imgProxyPath, serveImage, imageSize, notAPhoto, IMG_MAX_BYTES } from "../worker/imgproxy.ts";

let n = 0;
const t = async (name: string, f: () => unknown | Promise<unknown>) => { await f(); n++; console.log("ok  " + name); };

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
const img = (bytes: Uint8Array, ct = "image/jpeg", extra: Record<string, string> = {}) => new Response(bytes, { headers: { "content-type": ct, ...extra } });
const never = () => false;

// ---- SSRF: URL validation ----
await t("validate accepts a normal https image URL", () => assert.ok(validateImageUrl("https://www.example-cafe.co.uk/img/a.jpg?x=1&y=2")));
for (const bad of [
  "http://example.com/a.jpg", "ftp://example.com/a.jpg", "file:///etc/passwd", "data:image/png;base64,AAAA", "javascript:alert(1)",
  "https://localhost/a.jpg", "https://localhost./a.jpg", "https://foo.localhost/a.jpg", "https://intranet/a.jpg",
  "https://127.0.0.1/a.jpg", "https://10.0.0.5/a.jpg", "https://192.168.1.1/a.jpg", "https://169.254.169.254/latest/meta-data/",
  "https://2130706433/a.jpg", "https://0x7f000001/a.jpg", "https://0177.0.0.1/a.jpg", "https://127.1/a.jpg", "https://[::1]/a.jpg", "https://[fd00::1]/a.jpg",
  "https://example.com:8080/a.jpg", "https://example.com:22/a.jpg", "https://user:pw@example.com/a.jpg", "https://printer.local/a.jpg",
  "https://db.internal/a.jpg", "https://router.lan/a.jpg", "https://a.b.test/a.jpg", "https://exa mple.com/a.jpg", "", null, undefined,
  "https://" + "a".repeat(300) + ".com/x.jpg", "https://example.com/" + "a".repeat(2100),
]) await t(`validate rejects ${String(bad).slice(0, 50)}`, () => assert.equal(validateImageUrl(bad as string), null));
await t("validate accepts explicit :443", () => assert.ok(validateImageUrl("https://example.com:443/a.jpg")));

// ---- Type sniffing ----
await t("sniff jpeg/png/gif/webp/avif", () => {
  assert.equal(sniffImage(JPEG), "image/jpeg");
  assert.equal(sniffImage(PNG), "image/png");
  assert.equal(sniffImage(new TextEncoder().encode("GIF89a....")), "image/gif");
  assert.equal(sniffImage(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ")), "image/webp");
  assert.equal(sniffImage(new Uint8Array([0, 0, 0, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66, 0, 0])), "image/avif");
});
await t("sniff rejects svg, html, mp4 and empty", () => {
  assert.equal(sniffImage(SVG), null);
  assert.equal(sniffImage(new TextEncoder().encode("<html>")), null);
  assert.equal(sniffImage(new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32, 0, 0])), null);
  assert.equal(sniffImage(new Uint8Array()), null);
});

// ---- fetchImageSafely ----
await t("success, and what we send to the origin", async () => {
  let seen: { url: string; init: RequestInit } | null = null;
  const f = (async (u: string, init: RequestInit) => { seen = { url: u, init }; return img(JPEG); }) as unknown as typeof fetch;
  const r = await fetchImageSafely("https://shop.example.com/a.jpg", never, f);
  assert.ok(r.ok && r.mime === "image/jpeg" && r.host === "shop.example.com");
  const h = new Headers((seen as any).init.headers);
  assert.match(h.get("user-agent")!, /^Radar4Life/);
  for (const k of ["referer", "cookie", "authorization", "x-forwarded-for", "cf-connecting-ip"]) assert.equal(h.get(k), null, k);
  assert.equal((seen as any).init.redirect, "manual");
});
await t("serves the sniffed type, not the origin's claim", async () => {
  const f = (async () => img(PNG, "image/jpeg")) as unknown as typeof fetch;
  const r = await fetchImageSafely("https://shop.example.com/a.jpg", never, f);
  assert.ok(r.ok && r.mime === "image/png");
});
await t("rejects svg by content-type", async () => {
  const f = (async () => img(SVG, "image/svg+xml")) as unknown as typeof fetch;
  assert.deepEqual(await fetchImageSafely("https://shop.example.com/a.svg", never, f), { ok: false, why: "badtype" });
});
await t("rejects svg disguised as image/png", async () => {
  const f = (async () => img(SVG, "image/png")) as unknown as typeof fetch;
  assert.deepEqual(await fetchImageSafely("https://shop.example.com/a.png", never, f), { ok: false, why: "badtype" });
});
await t("rejects html and text", async () => {
  const f = (async () => new Response("<html>", { headers: { "content-type": "text/html" } })) as unknown as typeof fetch;
  assert.deepEqual(await fetchImageSafely("https://shop.example.com/a", never, f), { ok: false, why: "badtype" });
});
await t("rejects oversize by Content-Length", async () => {
  const f = (async () => img(JPEG, "image/jpeg", { "content-length": String(IMG_MAX_BYTES + 1) })) as unknown as typeof fetch;
  assert.deepEqual(await fetchImageSafely("https://shop.example.com/a.jpg", never, f), { ok: false, why: "toobig" });
});
await t("rejects oversize when Content-Length lies or is missing (stream cap)", async () => {
  const big = new Uint8Array(IMG_MAX_BYTES + 10); big.set(JPEG);
  const f = (async () => new Response(new ReadableStream({ start(c) { c.enqueue(big.slice(0, 1_000_000)); c.enqueue(big.slice(1_000_000)); c.close(); } }), { headers: { "content-type": "image/jpeg", "content-length": "100" } })) as unknown as typeof fetch;
  assert.deepEqual(await fetchImageSafely("https://shop.example.com/a.jpg", never, f), { ok: false, why: "toobig" });
});
await t("accepts exactly the max size", async () => {
  const b = new Uint8Array(IMG_MAX_BYTES); b.set(JPEG);
  const f = (async () => img(b)) as unknown as typeof fetch;
  assert.ok((await fetchImageSafely("https://shop.example.com/a.jpg", never, f)).ok);
});
await t("timeout (4 s) aborts a hanging origin", async () => {
  const f = ((_u: string, init: RequestInit) => new Promise((_res, rej) => init.signal!.addEventListener("abort", () => rej(Object.assign(new Error("x"), { name: "AbortError" }))))) as unknown as typeof fetch;
  const t0 = Date.now();
  assert.deepEqual(await fetchImageSafely("https://slow.example.com/a.jpg", never, f), { ok: false, why: "timeout" });
  const dt = Date.now() - t0; assert.ok(dt >= 3900 && dt < 5500, `took ${dt}`);
});
await t("timeout also covers a slow body", async () => {
  const f = ((_u: string, init: RequestInit) => Promise.resolve(new Response(new ReadableStream({ start(c) { c.enqueue(JPEG); init.signal!.addEventListener("abort", () => c.error(Object.assign(new Error("x"), { name: "AbortError" }))); } }), { headers: { "content-type": "image/jpeg" } }))) as unknown as typeof fetch;
  assert.deepEqual(await fetchImageSafely("https://slow.example.com/a.jpg", never, f), { ok: false, why: "timeout" });
});
await t("403 and 429 are reported once, never retried", async () => {
  for (const [status, why] of [[403, "denied"], [401, "denied"], [429, "limited"]] as const) {
    let calls = 0;
    const f = (async () => { calls++; return new Response("no", { status }); }) as unknown as typeof fetch;
    assert.deepEqual(await fetchImageSafely("https://shop.example.com/a.jpg", never, f), { ok: false, why });
    assert.equal(calls, 1);
  }
});
await t("404/500 give error", async () => {
  for (const status of [404, 500]) assert.deepEqual(await fetchImageSafely("https://shop.example.com/a.jpg", never, (async () => new Response("", { status })) as unknown as typeof fetch), { ok: false, why: "error" });
});
for (const loc of ["http://example.com/a.jpg", "https://127.0.0.1/a.jpg", "https://localhost/a.jpg", "https://169.254.169.254/", "https://example.com:8443/a.jpg", "//10.0.0.1/a.jpg", "https://[::1]/"]) {
  await t(`redirect to ${loc} is refused and never fetched`, async () => {
    const urls: string[] = [];
    const f = (async (u: string) => { urls.push(u); return urls.length === 1 ? new Response(null, { status: 302, headers: { location: loc } }) : img(JPEG); }) as unknown as typeof fetch;
    const r = await fetchImageSafely("https://shop.example.com/a.jpg", never, f);
    assert.equal(r.ok, false); assert.equal(urls.length, 1);
  });
}
await t("follows 2 redirects, relative Location included", async () => {
  const urls: string[] = [];
  const f = (async (u: string) => { urls.push(u); if (urls.length === 1) return new Response(null, { status: 301, headers: { location: "/b.jpg" } }); if (urls.length === 2) return new Response(null, { status: 302, headers: { location: "https://cdn.example.net/c.jpg" } }); return img(JPEG); }) as unknown as typeof fetch;
  const r = await fetchImageSafely("https://shop.example.com/a.jpg", never, f);
  assert.ok(r.ok && r.host === "cdn.example.net"); assert.deepEqual(urls, ["https://shop.example.com/a.jpg", "https://shop.example.com/b.jpg", "https://cdn.example.net/c.jpg"]);
});
await t("a 3rd redirect is refused", async () => {
  let calls = 0;
  const f = (async () => { calls++; return new Response(null, { status: 302, headers: { location: `https://shop.example.com/${calls}.jpg` } }); }) as unknown as typeof fetch;
  assert.equal((await fetchImageSafely("https://shop.example.com/a.jpg", never, f)).ok, false); assert.equal(calls, 3);
});
await t("blocklist is checked on every hop", async () => {
  const set = new Set(["evil.example.org"]);
  let calls = 0;
  const f = (async () => { calls++; return new Response(null, { status: 302, headers: { location: "https://img.evil.example.org/a.jpg" } }); }) as unknown as typeof fetch;
  assert.deepEqual(await fetchImageSafely("https://shop.example.com/a.jpg", h => hostIsBlocked(h, set), f), { ok: false, why: "blocked" });
  assert.equal(calls, 1);
  assert.deepEqual(await fetchImageSafely("https://www.evil.example.org/a.jpg", h => hostIsBlocked(h, set), f), { ok: false, why: "blocked" });
});
await t("hostIsBlocked matches parents but not lookalikes", () => {
  const s = new Set(["shop.co.uk"]);
  assert.ok(hostIsBlocked("shop.co.uk", s)); assert.ok(hostIsBlocked("cdn.shop.co.uk", s));
  assert.ok(!hostIsBlocked("myshop.co.uk", s)); assert.ok(!hostIsBlocked("co.uk", s));
});

// ---- serveImage: cache, ids, no visitor data ----
class FakeCache { m = new Map<string, Response>(); async match(r: Request) { const x = this.m.get(r.url); return x ? x.clone() : undefined; } async put(r: Request, x: Response) { this.m.set(r.url, x); } }
const fc = new FakeCache();
(globalThis as any).caches = { default: fc };
let dbReads = 0;
const rows: Record<string, any> = { items: { 7: { u: "https://shop.example.com/a.jpg?a=1&amp;b=2" }, 8: { u: null } }, business_posts: { 3: { u: "https://biz.example.com/c.png" } }, img_blocklist: [] as any[] };
const env: any = { DB: { prepare: (sql: string) => ({ bind: (id: number) => ({ first: async () => { dbReads++; return (sql.includes("FROM items") ? rows.items : rows.business_posts)[id] ?? null; } }), all: async () => ({ results: rows.img_blocklist }) }) } };
const ctx: any = { waitUntil: (p: Promise<unknown>) => { pending.push(p); } }; const pending: Promise<unknown>[] = [];
let origin = 0; const realFetch = globalThis.fetch;
let lastUrl = "";
globalThis.fetch = (async (u: string) => { origin++; lastUrl = u; return u.includes(".png") ? img(PNG, "image/png") : img(JPEG); }) as any;
const req = (p: string) => new Request("https://radar4life.com" + p, { headers: { cookie: "x=1", "x-forwarded-for": "9.9.9.9", referer: "https://radar4life.com/feed" } });

await t("serveImage: id from DB, &amp; decoded, headers hardened", async () => {
  const r = await serveImage(req("/api/img/i7?v=abc"), env, ctx, "i7"); await Promise.all(pending);
  assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "image/jpeg");
  assert.equal(r.headers.get("x-content-type-options"), "nosniff"); assert.equal(r.headers.get("x-img-host"), null);
  assert.match(r.headers.get("cache-control")!, /max-age=86400/); assert.equal(lastUrl, "https://shop.example.com/a.jpg?a=1&b=2");
});
await t("serveImage: second call and random ?v= do not hit the origin again", async () => {
  const before = origin;
  for (const v of ["abc", "zzz", "1", "2", "3"]) assert.equal((await serveImage(req("/api/img/i7?v=" + v), env, ctx, "i7")).status, 200);
  assert.equal(origin, before);
});
await t("serveImage: business image works", async () => { const r = await serveImage(req("/api/img/b3"), env, ctx, "b3"); await Promise.all(pending); assert.equal(r.headers.get("content-type"), "image/png"); });
await t("serveImage: bad ids, missing rows, null url all 404 without touching the origin", async () => {
  const before = origin;
  for (const id of ["x1", "i", "i-1", "i1e3", "../../etc", "i12345678901", "u7", "i7/../i8", "https://evil.com/a.jpg", "i999", "i8"]) assert.equal((await serveImage(req("/api/img/" + id), env, ctx, id)).status, 404, id);
  assert.equal(origin, before);
});
await t("serveImage: failures are 404 and cached briefly (no hammering)", async () => {
  rows.items[20] = { u: "https://deny.example.com/a.jpg" };
  globalThis.fetch = (async () => { origin++; return new Response("no", { status: 403 }); }) as any;
  const b = origin; const r1 = await serveImage(req("/api/img/i20"), env, ctx, "i20"); await Promise.all(pending);
  const r2 = await serveImage(req("/api/img/i20"), env, ctx, "i20");
  assert.equal(r1.status, 404); assert.equal(r2.status, 404); assert.equal(origin - b, 1); assert.match(r1.headers.get("cache-control")!, /max-age=3600/); assert.equal(r1.headers.get("x-img-why"), "denied"); assert.equal(r2.headers.get("x-img-why"), "denied");
});
await t("serveImage: blocklist applies even to already cached images", async () => {
  rows.img_blocklist = [{ domain: "shop.example.com" }];
  // loadBlocked caches for 60 s, so go through the admin path that clears it
  const { manageImgBlock } = await import("../worker/imgproxy.ts");
  const dbRuns: any[] = [];
  const env2: any = { DB: { prepare: (_s: string) => ({ bind: (...a: any[]) => ({ run: async () => { dbRuns.push(a); } }) }) } };
  const res = await manageImgBlock(env2, { domain: "https://www.Shop.example.com/page", reason: "owner asked" });
  assert.equal(res.status, 200); assert.equal(dbRuns[0][0], "shop.example.com");
  const r = await serveImage(req("/api/img/i7"), env, ctx, "i7"); assert.equal(r.status, 404);
  assert.equal((await manageImgBlock(env2, { domain: "not a domain" })).status, 400);
});
await t("imgProxyPath is same-origin and changes with the stored URL", () => {
  const a = imgProxyPath("i", 5, "https://x.com/a.jpg"), b = imgProxyPath("i", 5, "https://x.com/b.jpg");
  assert.match(a, /^\/api\/img\/i5\?v=[a-z0-9]+$/); assert.notEqual(a, b);
});

// ---- Photo quality: sizes from headers, then the rules ----
const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const pngOf = (w: number, h: number, total = 5000) => { const b = new Uint8Array(total); b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, ...be32(w), ...be32(h)]); return b; };
const jpegOf = (w: number, h: number, total = 5000) => { const b = new Uint8Array(total); b.set([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xdb, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3]); return b; };
const gifOf = (w: number, h: number) => new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, w & 255, w >> 8, h & 255, h >> 8, 0, 0]);
const webpX = (w: number, h: number) => { const b = new Uint8Array(40); b.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58, 10, 0, 0, 0, 0, 0, 0, 0, (w - 1) & 255, ((w - 1) >> 8) & 255, ((w - 1) >> 16) & 255, (h - 1) & 255, ((h - 1) >> 8) & 255, ((h - 1) >> 16) & 255]); return b; };
const webpL = (w: number, h: number) => { const v = (w - 1) | ((h - 1) << 14); const b = new Uint8Array(40); b.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4c, 0, 0, 0, 0, 0x2f, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255]); return b; };
const webpLossy = (w: number, h: number) => { const b = new Uint8Array(40); b.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20, 0, 0, 0, 0, 0, 0, 0, 0x9d, 0x01, 0x2a, w & 255, w >> 8, h & 255, h >> 8]); return b; };
const avifOf = (w: number, h: number) => { const b = new Uint8Array(80); b.set([0, 0, 0, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66], 0); b.set([0, 0, 0, 20, 0x69, 0x73, 0x70, 0x65, 0, 0, 0, 0, ...be32(w), ...be32(h)], 40); return b; };
await t("imageSize reads png, jpeg, gif, webp (3 kinds) and avif headers", () => {
  assert.deepEqual(imageSize(pngOf(1200, 630), "image/png"), { w: 1200, h: 630 });
  assert.deepEqual(imageSize(jpegOf(1500, 650), "image/jpeg"), { w: 1500, h: 650 });
  assert.deepEqual(imageSize(gifOf(500, 300), "image/gif"), { w: 500, h: 300 });
  assert.deepEqual(imageSize(webpX(1200, 628), "image/webp"), { w: 1200, h: 628 });
  assert.deepEqual(imageSize(webpL(900, 700), "image/webp"), { w: 900, h: 700 });
  assert.deepEqual(imageSize(webpLossy(1000, 800), "image/webp"), { w: 1000, h: 800 });
  assert.deepEqual(imageSize(avifOf(1200, 630), "image/avif"), { w: 1200, h: 630 });
  assert.equal(imageSize(new Uint8Array([0xff, 0xd8, 0xff]), "image/jpeg"), null);
});
const U = (p: string) => new URL("https://x.example.com" + p);
await t("notAPhoto: a normal photo is kept", () => assert.equal(notAPhoto(U("/sites/default/files/2024/dome.jpg"), jpegOf(1200, 630, 100_000), "image/jpeg"), null));
await t("notAPhoto: logo and placeholder paths are dropped, 'catalogue' and Drupal 'default' are not", () => {
  const ok = jpegOf(1200, 630, 100_000);
  for (const p of ["/images/BHCC-Logo-wide.jpg", "/up/birm_gym_aca_logo.png", "/a/favicon.png", "/a/placeholder.jpg", "/a/no-image.jpg", "/a/default-og.jpg"]) assert.equal(notAPhoto(U(p), ok, "image/jpeg"), "url", p);
  for (const p of ["/catalogue/a.jpg", "/sites/default/files/a.jpg", "/a/technology.jpg"]) assert.equal(notAPhoto(U(p), ok, "image/jpeg"), null, p);
});
await t("notAPhoto: too small, banner and tall strips are dropped", () => {
  assert.equal(notAPhoto(U("/a.jpg"), jpegOf(300, 300, 50_000), "image/jpeg"), "small");
  assert.equal(notAPhoto(U("/a.jpg"), jpegOf(2400, 400, 400_000), "image/jpeg"), "shape");
  assert.equal(notAPhoto(U("/a.jpg"), jpegOf(400, 1600, 300_000), "image/jpeg"), "shape");
  assert.equal(notAPhoto(U("/a.jpg"), jpegOf(1710, 515, 200_000), "image/jpeg"), null);
});
await t("notAPhoto: flat graphics and gradients (very few bytes per pixel) are dropped", () => {
  assert.equal(notAPhoto(U("/a.jpg"), jpegOf(1200, 630, 20_000), "image/jpeg"), "flat"); // 0.21 bpp
  assert.equal(notAPhoto(U("/a.png"), pngOf(1200, 1200, 60_000), "image/png"), "flat"); // 0.33 bpp
  assert.equal(notAPhoto(U("/a.png"), pngOf(1200, 627, 317_000), "image/png"), null); // 3.4 bpp, a real photo
  assert.equal(notAPhoto(U("/a.avif"), avifOf(1200, 630), "image/avif"), "flat"); // the 80-byte test file is tiny
});
await t("unknown size is let through, never lose a photo on a guess", () => assert.equal(notAPhoto(U("/a.jpg"), new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg"), null));
await t("fetch refuses a not-a-photo image with its own reason", async () => {
  const f = (async () => img(jpegOf(200, 200, 30_000))) as unknown as typeof fetch;
  assert.deepEqual(await fetchImageSafely("https://shop.example.com/a.jpg", never, f), { ok: false, why: "notphoto" });
});
await t("serveImage: logos 404 for a week with a reason, and 429 honours Retry-After (1 h to 6 h)", async () => {
  rows.items[30] = { u: "https://photos.example.org/logo.jpg" }; rows.items[31] = { u: "https://busy.example.com/a.jpg" };
  globalThis.fetch = (async (u: string) => u.includes("logo") ? img(jpegOf(1200, 630, 100_000)) : new Response("slow down", { status: 429, headers: { "retry-after": "7200" } })) as any;
  const a = await serveImage(req("/api/img/i30"), env, ctx, "i30"), b = await serveImage(req("/api/img/i31"), env, ctx, "i31");
  assert.equal(a.status, 404); assert.equal(a.headers.get("x-img-why"), "notphoto"); assert.match(a.headers.get("cache-control")!, /max-age=604800/);
  assert.equal(b.headers.get("x-img-why"), "limited"); assert.match(b.headers.get("cache-control")!, /max-age=7200/);
});
globalThis.fetch = realFetch;
console.log(`\n${n} tests passed`);

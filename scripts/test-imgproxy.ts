// Run: node scripts/test-imgproxy.ts   (Node 22+, strips types itself)
import assert from "node:assert/strict";
import { validateImageUrl, sniffImage, fetchImageSafely, hostIsBlocked, imgProxyPath, serveImage, IMG_MAX_BYTES } from "../worker/imgproxy.ts";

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
  assert.equal(r1.status, 404); assert.equal(r2.status, 404); assert.equal(origin - b, 1); assert.match(r1.headers.get("cache-control")!, /max-age=21600/);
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
globalThis.fetch = realFetch;
console.log(`\n${n} tests passed`);

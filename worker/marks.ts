// A shop's word mark from Wikimedia Commons, through our own address: visitors never contact Wikimedia. Only files from the list in src/marks.ts. Needs no database, so the test address can use it too.
import { fileOf } from "../src/marks";
import { fetchImageSafely } from "./imgproxy";

export async function serveMark(req: Request, ctx: { waitUntil(p: Promise<unknown>): void }, slug: string): Promise<Response> {
  const file = fileOf(slug), no = (ttl: number) => new Response(null, { status: 404, headers: { "cache-control": `public, max-age=${ttl}` } });
  if (!file) return no(3600);
  const cache = (caches as unknown as { default: Cache }).default, key = new Request(`${new URL(req.url).origin}/api/mark/${slug}?2`), hit = await cache.match(key);
  if (hit) return hit;
  const ask = () => fetchImageSafely(`https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=330`, () => false, fetch, { logo: true, accept: "image/png,image/webp" });
  let got = await ask(); if (!got.ok && got.why === "error") got = await ask(); // Wikimedia now and then drops one of many asked at once

  const res = got.ok ? new Response(got.bytes as unknown as BodyInit, { headers: { "content-type": got.mime, "cache-control": "public, max-age=2592000", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox" } }) : no(300);
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

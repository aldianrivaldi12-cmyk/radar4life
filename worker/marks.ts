// A shop's word mark from Wikimedia Commons, through our own address: visitors never contact Wikimedia. Only files from the list in src/marks.ts. Needs no database, so the test address can use it too.
import { fileOf } from "../src/marks";
import { fetchImageSafely } from "./imgproxy";

export async function serveMark(req: Request, ctx: { waitUntil(p: Promise<unknown>): void }, slug: string): Promise<Response> {
  const file = fileOf(slug), no = (ttl: number) => new Response(null, { status: 404, headers: { "cache-control": `public, max-age=${ttl}` } });
  if (!file) return no(3600);
  const cache = (caches as unknown as { default: Cache }).default, key = new Request(`${new URL(req.url).origin}/api/mark/${slug}`), hit = await cache.match(key);
  if (hit) return hit;
  const got = await fetchImageSafely(`https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=330`, () => false, fetch, { logo: true, accept: "image/png,image/webp" });
  const res = got.ok ? new Response(got.bytes as unknown as BodyInit, { headers: { "content-type": got.mime, "cache-control": "public, max-age=2592000", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox" } }) : no(got.why === "limited" ? 900 : 3600);
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

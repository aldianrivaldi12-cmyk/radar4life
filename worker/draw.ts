import { Resvg, initWasm } from "@resvg/resvg-wasm";
import wasm from "@resvg/resvg-wasm/index_bg.wasm";
import bold from "./art/bold.ttf";
import text from "./art/text.ttf";
import poster from "./art/poster.ttf";
import { shopOf } from "../src/air";
import { brandDomain } from "./brand";
import type { Item } from "../src/lib";
import { starOf, wideSvg, type Art, type Card, type Pic } from "./card";
import { needs, pictureSvg } from "./cardStyles";
import { CHAINS } from "./chains";
import { FILM, make, type FilmMaker } from "./film";
import filmWasm from "./art/film.wasm";
import { fetchImageSafely, hostIsBlocked, loadBlocked } from "./imgproxy";
import type { Env } from "./index";

/* Turns a card into a PNG inside the Worker (paid plan: about half a second of computing per picture). No outside service. */
let ready = false; // a plain value, never a shared promise: see "Reliability and speed rules" in CLAUDE.md
const b64 = (b: ArrayBuffer | Uint8Array) => Buffer.from(b as Uint8Array).toString("base64");
/** The shop's own icon, only PNG or JPEG (the drawing library reads nothing else). Without one the card shows the shop's initials. */
async function logosOf(env: Env, c: Card): Promise<Map<number, Pic>> {
  const out = new Map<number, Pic>(), blocked = await loadBlocked(env).catch(() => new Set<string>());
  await Promise.all(c.items.slice(0, 5).map(async i => {
    const site = CHAINS.find(x => x.name.toLowerCase() === shopOf(i).toLowerCase())?.site, tries = [...new Set([brandDomain(i.sourceUrl, i.website), brandDomain(site)].filter((d): d is string => !!d))];
    // The offer may link to a side address (groceries.morrisons.com): then any address that begins with the shop's own name will do.
    const name = shopOf(i).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40), rows = (await env.DB.prepare(`SELECT domain, icon_url FROM brand_logo WHERE icon_url IS NOT NULL AND (domain IN (${tries.map(() => "?").join(",") || "''"}) OR (? <> '' AND domain LIKE ? || '%'))`).bind(...tries, name.length > 3 ? name : "", name).all<{ domain: string; icon_url: string }>().catch(() => null))?.results ?? [];
    for (const { domain: d, icon_url: url } of rows.sort((a, b) => (tries.indexOf(a.domain) + 1 || 9) - (tries.indexOf(b.domain) + 1 || 9)).slice(0, 4)) {
      if (hostIsBlocked(d, blocked)) continue;
      const got = await fetchImageSafely(url, h => hostIsBlocked(h, blocked), fetch, { logo: true, accept: "image/png,image/jpeg" }); if (got.ok && /^image\/(png|jpeg)$/.test(got.mime)) { out.set(i.id, { data: b64(got.bytes), mime: got.mime }); return; }
    }
  }));
  return out;
}
/** What the picture needs, fetched, and the drawing library ready. */
async function gather(env: Env, c: Card, wide: boolean, given?: ReturnType<typeof needs>) {
  const want: ReturnType<typeof needs> = given ?? (wide ? { who: starOf(c) } : needs(c)), who = want.who, part = async (f: string) => { const r = await env.ASSETS.fetch(new Request(`https://radar4life.com/${f}`)); if (!r.ok || !(r.headers.get("content-type") ?? "").startsWith("image/")) throw new Error(`Picture part missing: ${f}`); return b64(await r.arrayBuffer()); };
  const [rgb, mask, photo, logos] = await Promise.all([who ? part(`people/${who}.jpg`) : "", who ? part(`people/${who}-m.png`) : "", want.photo ? part(`photos/${want.photo}.jpg`) : undefined, logosOf(env, c)]);
  if (!ready) { try { await initWasm(wasm); } catch (e) { if (!/already/i.test(String(e))) throw e; } ready = true; }
  return { person: { rgb, mask }, photo, logos };
}
const FONT = () => ({ fontBuffers: [bold, text, poster].map(f => new Uint8Array(f)), loadSystemFonts: false }) as never;
export async function draw(env: Env, c: Card, wide = false): Promise<Uint8Array> {
  const art = await gather(env, c, wide), r = new Resvg((wide ? wideSvg : pictureSvg)(c, art), { font: FONT(), ...(wide ? { fitTo: { mode: "width" as const, value: 800 } } : {}) }); // the wide one is for link previews: WhatsApp drops a heavy picture (365 KB at 1200 wide)
  try { const img = r.render(); try { return img.asPng().slice(); } finally { img.free(); } } finally { r.free(); }
}
/** Any other picture of ours, made for one use: `photo` is a file in public/photos, `make` writes the drawing. */
export async function drawing(env: Env, photo: string | undefined, items: Item[], make: (art: Art) => string, width = 0): Promise<Uint8Array> {
  const art = await gather(env, { kind: "new", items, day: "", now: 0, seed: 0 }, false, { photo }), r = new Resvg(make(art), { font: FONT(), ...(width ? { fitTo: { mode: "width" as const, value: width } } : {}) });
  try { const img = r.render(); try { return img.asPng().slice(); } finally { img.free(); } } finally { r.free(); }
}
/** The same picture as a silent film of under six seconds (MP4). About four seconds of computing, so it is made once per post and then kept. */
export async function film(env: Env, c: Card): Promise<Uint8Array> {
  const art = await gather(env, c, false), font = FONT(), maker = (await WebAssembly.instantiate(filmWasm as WebAssembly.Module, {})) as unknown as { exports: FilmMaker };
  return make(maker.exports, pictureSvg(c, art), c, svg => { const r = new Resvg(svg, { fitTo: { mode: "width", value: FILM.w }, font }); try { const img = r.render(); try { return img.pixels.slice(); } finally { img.free(); } } finally { r.free(); } });
}

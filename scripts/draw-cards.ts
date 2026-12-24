// Draws every look with 1, 2, 3 and 5 offers and a day without offers into /tmp/cards, with the same library as the Worker.
// With "film" as second word it also writes the films (/tmp/cards/*.mp4).
// Run: npx esbuild scripts/draw-cards.ts --bundle --platform=node --format=esm --external:node:* --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/dc.mjs && node /tmp/dc.mjs [round] [film]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Resvg, initWasm } from "@resvg/resvg-wasm";
import type { Item } from "../src/lib";
import type { Card } from "../worker/card.ts";
import { STYLES, needs, pictureSvg } from "../worker/cardStyles.ts";
import { FILM, make, moveOf, type FilmMaker } from "../worker/film.ts";
await initWasm(readFileSync("node_modules/@resvg/resvg-wasm/index_bg.wasm")); mkdirSync("/tmp/cards", { recursive: true });
const now = Date.parse("2026-12-24T17:00:00Z") / 1000, it = (id: number, placeName: string, title: string, valueLabel: string, category: string, end = 0) => ({ id, placeName, title, valueLabel, category, type: /code/i.test(title) ? "coupons" : "deals", online: true, source: "curated", sourceUrl: "https://example.com", checkedAt: now - 3600, endAt: end || now + 9e6, officialEnd: end || undefined, startAt: now - 9e4 }) as unknown as Item;
const all = [it(1, "IKEA", "Winter sale: up to 50% off hundreds of products", "Up to 50% off", "home", now + 24 * 86400), it(2, "Molton Brown", "50% off any Signature Candle when you spend £60 (code CANDLE)", "50% off candle, CANDLE", "beauty"), it(3, "Alton Towers", "2 for 1 tickets when you book online", "2 for 1", "tickets"), it(4, "Next", "Sale: at least 50% off, online from 4pm on 24 December", "At least 50% off", "fashion"), it(5, "Trainline", "A third off rail fares with a £35 Railcard", "1/3 off, £35/year", "travel")];
const b64 = (f: string) => readFileSync(f).toString("base64"), fonts = ["bold", "text", "poster"].map(f => new Uint8Array(readFileSync(`worker/art/${f}.ttf`)));
const round = Number(process.argv[2] ?? 0); let ms = 0, most = 0;
STYLES.forEach((s, k) => { for (const n of [1, 2, 3, 5, 0]) {
  if (!n && !["poster", "cover", "scene"].includes(s)) continue;
  const items = n === 1 ? [all[(k + round) % 5]] : all.slice(0, n), c: Card = { kind: n === 1 ? "star" : n === 5 ? "five" : n ? "new" : "day", items, day: "2026-12-24", now, seed: round * 10 + k, ...(n ? {} : { hook: "Happy New Year. Let's make it a cheaper one", lines: ["Many places are closed today.", "Good day for a walk, and for one look at your bills."], go: "Find money you could claim" }) };
  const w = needs(c), svg = pictureSvg(c, { person: { rgb: w.who ? b64(`public/people/${w.who}.jpg`) : "", mask: w.who ? b64(`public/people/${w.who}-m.png`) : "" }, photo: w.photo && b64(`public/photos/${w.photo}.jpg`), logos: new Map() }); if (/NaN|undefined/.test(svg.replace(/base64,[^"]*/g, ""))) throw new Error(`${s} ${n}`);
  const t = performance.now(), r = new Resvg(svg, { font: { fontBuffers: fonts, loadSystemFonts: false } as never }), png = r.render().asPng(); ms = Math.max(ms, performance.now() - t); most = Math.max(most, png.length); writeFileSync(`/tmp/cards/${s}-${n}.png`, png);
  if (process.argv[3] !== "film") continue; const t1 = performance.now(), maker = new WebAssembly.Instance(new WebAssembly.Module(readFileSync("worker/art/film.wasm")), {}).exports as unknown as FilmMaker;
  const film = make(maker, svg, c, q => { const e = new Resvg(q, { fitTo: { mode: "width", value: FILM.w }, font: { fontBuffers: fonts, loadSystemFonts: false } as never }), i = e.render(), px = i.pixels.slice(); i.free(); e.free(); return px; });
  writeFileSync(`/tmp/cards/${s}-${n}.mp4`, film); console.log(s, n, moveOf(c), `${Math.round((performance.now() - t1) / 100) / 10} s`, `${Math.round(film.length / 1024)} KB`, `${Math.round(maker.memory.buffer.byteLength / 1e6)} MB`);
} });
console.log(`slowest ${Math.round(ms)} ms, largest ${Math.round(most / 1024)} KB`);

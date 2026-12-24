// Draws the kids picture of a few cities into /tmp/cards. Save /api/kids-near?lat=..&lng=.. of each city as /tmp/near-<slug>.json first.
// Run: npx esbuild scripts/draw-kids.ts --bundle --platform=node --format=esm --external:node:* --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/dk.mjs && node /tmp/dk.mjs 2027-01-07 leeds edinburgh brighton
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Resvg, initWasm } from "@resvg/resvg-wasm";
import { CITIES } from "../src/cities.ts";
import { kidsText, kidsWeek } from "../src/kidsWeek.ts";
import { kidStar, kidsSvg } from "../worker/kidsCard.ts";
await initWasm(readFileSync("node_modules/@resvg/resvg-wasm/index_bg.wasm")); mkdirSync("/tmp/cards", { recursive: true });
const [day, ...slugs] = process.argv.slice(2), b64 = (f: string) => readFileSync(f).toString("base64"), fonts = ["bold", "text", "poster"].map(f => new Uint8Array(readFileSync(`worker/art/${f}.ttf`)));
slugs.forEach((slug, k) => { const c = CITIES.find(x => x.slug === slug)!, picks = kidsWeek(day, JSON.parse(readFileSync(`/tmp/near-${slug}.json`, "utf8"))), who = kidStar(k);
  const svg = kidsSvg(c.name, slug, day, picks, { person: { rgb: b64(`public/people/${who}.jpg`), mask: b64(`public/people/${who}-m.png`) }, logos: new Map() }, k); if (/NaN|undefined/.test(svg.replace(/base64,[^"]*/g, ""))) throw new Error(slug);
  writeFileSync(`/tmp/cards/kids-${slug}.png`, new Resvg(svg, { font: { fontBuffers: fonts, loadSystemFonts: false } as never }).render().asPng()); if (!k) console.log(kidsText(c.name, slug, day, picks)); });

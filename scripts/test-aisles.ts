// Run: npx esbuild scripts/test-aisles.ts --bundle --platform=node --format=esm --external:node:* --external:cloudflare:* --outfile=node_modules/.t.mjs --log-level=error && node --no-warnings node_modules/.t.mjs [online.json]  (a saved list: prints every aisle, to read)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AISLES, aislesOf, movedCat } from "../src/aisles";
import type { CatLike } from "../src/categories";
const is = (category: string, placeName: string, title: string, want: string) => assert.equal(aislesOf({ category, placeName, title, online: true, source: "curated" }).join(), want, `${placeName}: ${title}`);
is("fashion", "M&S", "Sale up to 50% off clothes and homeware", "fashion,home"); is("fashion", "M&S", "2 for £69 on Men's Non-Iron Shirts", "fashion"); is("home", "B&M", "15% off any indoor furniture", "home"); is("family", "B&M", "2 for £20 on selected Christmas toys", "gifts");
is("beauty", "Boots", "3 for 2 mix and match deals", "beauty"); is("beauty", "Boots", "Boots sale", "beauty"); is("fashion", "Schuh", "UGG Classic Micro boots", "fashion"); is("shopping", "Decathlon", "DOMYOS folding treadmill, £200 off", "more"); is("shopping", "Pets at Home", "Save 40% on the Casetta Hooded Litter Tray", "more");
is("freebies", "Sofa.com", "Pick up to 6 free fabric swatches", "home"); is("freebies", "LibriVox", "Free public domain audiobooks over 21000 titles", "gifts"); is("fashion", "Goldsmiths", "Sale: up to 50% off watches", "fashion,gifts"); is("services", "Halfords", "Free 5-point car check", "more");
is("family", "Smyths Toys", "Nintendo Switch 2 console £389.99, save £30", "tech,gifts"); is("tech", "Currys", "Lenovo IdeaPad Slim 3 laptop", "tech"); is("tech", "Marks Electrical", "Half Price Installation and Free Recycling", "home"); is("supermarket", "Co-op", "Ferrero Rocher gift box", ""); is("tickets", "Vue", "Meerkat Movies: 2-for-1", ""); is("shopping", "Somebody new", "20% off", "more");
for (const a of AISLES) assert.equal(movedCat("/online", a.id), null, a.id); // a link to an aisle opens that aisle
assert.equal(movedCat("/online", "shopping")?.cat, "shops"); assert.equal(movedCat("/radar", "fashion")?.cat, "shops"); assert.equal(movedCat("/online", "shops"), null);
if (process.argv[2]) { const l = JSON.parse(readFileSync(process.argv[2], "utf8")).items as CatLike[]; for (const a of AISLES) { const x = l.filter(i => aislesOf(i).includes(a.id)); console.log(`\n${a.label} (${x.length}): ` + x.map(i => `${i.placeName}: ${i.title?.slice(0, 44)}`).join(" ; ")); } }
console.log("aisles: all ok");

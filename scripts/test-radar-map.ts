// npx esbuild scripts/test-radar-map.ts --bundle --platform=node --format=esm --outfile=/tmp/trm.mjs && node /tmp/trm.mjs
// Checks that prices sit at their true direction and distance, and never cover each other.
import { planRadar, reachOf } from "../src/radarMap.ts";
import { bearingDeg, compassWord as compass } from "../src/radar.ts";
const bearing = (a: number, b: number, c: number, d: number) => bearingDeg({ lat: a, lng: b }, { lat: c, lng: d });
let bad = 0; const ok = (n: string, v: boolean) => { if (!v) { bad++; console.log("WRONG", n); } };
ok("north", Math.abs(bearing(51, 0, 52, 0)) < 0.01); ok("east", Math.abs(bearing(51, 0, 51, 0.1) - 90) < 0.1); ok("west word", compass(bearing(51, 0, 51, -0.1)) === "west"); ok("wrap", compass(359) === "north");
ok("farther is farther", reachOf(2, 10) < reachOf(5, 10) && reachOf(10, 10) <= 0.921);
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
for (let run = 0; run < 200; run++) {
  const items = Array.from({ length: 60 }, (_, id) => { const la = 51 + (rnd() - 0.5) * 0.2, ln = (rnd() - 0.5) * 0.3, dy = (la - 51) * 69, dx = ln * 43.4; return { id, title: `T${id}`, placeName: `P${id}`, valueLabel: ["£4.45", "20% off", "Free entry", "From £12", "3 for 2", "Up to 70% off"][id % 6], category: ["tickets", "shops", "community", "food"][id % 4], source: "x", type: "deals", lat: la, lng: ln, distanceMiles: Math.hypot(dx, dy) }; }) as never[];
  const size = [288, 361, 430][run % 3], p = planRadar(items, 51, 0, size), h = size / 2;
  ok("some prices", p.blips.length >= 3); ok("inside reach", p.blips.every(b => b.item.distanceMiles! <= p.reach));
  for (const a of p.blips) for (const b of p.blips) if (a !== b) ok("no overlap", Math.abs(a.x - b.x) * h >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) * h >= 38);
}
console.log(bad ? `${bad} wrong` : "radar map: all ok"); process.exit(bad ? 1 : 0);

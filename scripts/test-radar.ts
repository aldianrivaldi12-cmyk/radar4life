// Run: npx esbuild scripts/test-radar.ts --bundle --platform=node --format=esm --outfile=/tmp/test-radar.mjs --log-level=warning && node /tmp/test-radar.mjs
import { radarFor, haversineMiles, bearingDeg, compassWord, walkMinutes, scaleFor } from "../src/radar.ts";
let fails = 0, n = 0;
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log("FAIL", m); } };
const eq = (a: unknown, b: unknown, m: string) => ok(a === b, `${m}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);
const near = (a: number, b: number, tol: number, m: string) => ok(Math.abs(a - b) <= tol, `${m}: got ${a} want ${b}±${tol}`);
const U = { lat: 50.8225, lng: -0.1372 };
const MI_LAT = 1 / 69.05, MI_LNG = 1 / (69.05 * Math.cos((U.lat * Math.PI) / 180));
const at = (northMi: number, eastMi: number) => ({ lat: U.lat + northMi * MI_LAT, lng: U.lng + eastMi * MI_LNG });
const post = (northMi: number, eastMi: number, o: Record<string, unknown> = {}) => {
  const p = at(northMi, eastMi); const d = Math.hypot(northMi, eastMi);
  return { postKey: "k" + Math.random(), source: "curated", officialEndAt: null as number | null, online: false, lat: p.lat, lng: p.lng, distanceMiles: Math.round(d * 10) / 10, ...o };
};
// geometry
near(haversineMiles(U, at(1, 0)), 1, 0.01, "1 mile north");
near(bearingDeg(U, at(1, 0)), 0, 0.5, "north bearing");
near(bearingDeg(U, at(0, 1)), 90, 0.5, "east bearing");
near(bearingDeg(U, at(-1, 0)), 180, 0.5, "south bearing");
near(bearingDeg(U, at(0, -1)), 270, 0.5, "west bearing");
near(bearingDeg(U, at(1, 1)), 45, 0.5, "north-east bearing");
eq(compassWord(0), "north", "N"); eq(compassWord(44), "north-east", "44 -> NE"); eq(compassWord(359), "north", "359 -> N"); eq(compassWord(200), "south", "200 -> S"); eq(compassWord(230), "south-west", "230 -> SW"); eq(compassWord(-90), "west", "-90 -> W");
// walking time: honest and monotonic
eq(walkMinutes(0.4), 10, "0.4 mi is about 10 min");
eq(walkMinutes(1), 25, "1 mi is about 25 min");
eq(walkMinutes(0.06), 2, "tiny distance is at least 1 min");
ok(walkMinutes(1.5) > walkMinutes(0.5), "longer is longer");
eq(scaleFor(0.4), 0.5, "scale for 0.4"); eq(scaleFor(0.43), 0.5, "0.43 fits 0.5"); eq(scaleFor(0.45), 1, "0.45 would sit on the edge: next ring"); eq(scaleFor(0.5), 1, "0.5 needs 1 so the dot is inside"); eq(scaleFor(1.4), 2, "scale for 1.4"); eq(scaleFor(9), 2, "capped");
// radarFor
const r = radarFor(post(0.4, 0), U)!;
ok(r !== null, "0.4 mi north has a radar");
eq(r.dirText, "north", "dir"); eq(r.walkText, "about 10 min walk", "walk text"); eq(r.scaleMiles, 0.5, "scale"); near(r.frac, 0.8, 0.03, "dot at 80% of the ring");
ok(/Estimate/.test(r.label), "label says it is an estimate");
eq(radarFor(post(0.4, 0, { online: true }), U), null, "online: none");
eq(radarFor(post(0.4, 0), null), null, "no user location: none");
eq(radarFor(post(0.4, 0, { distanceMiles: null }), U), null, "no distance: none");
eq(radarFor(post(0.4, 0, { lat: 0, lng: 0 }), U), null, "0,0 coordinates: none");
eq(radarFor(post(0.4, 0, { lat: NaN }), U), null, "NaN: none");
eq(radarFor(post(1.6, 0), U), null, "over 1.5 mi: none");
ok(radarFor(post(1.4, 0), U) !== null, "1.4 mi: shown");
eq(radarFor(post(0.02, 0), U), null, "right on top: none");
eq(radarFor(post(0.4, 0, { distanceMiles: 3.2 }), U), null, "server distance disagrees (stale location): none");
ok(radarFor(post(0.4, 0, { distanceMiles: 0.6 }), U) !== null, "small disagreement is fine");
console.log(fails ? `${fails} of ${n} FAILED` : `${n} radar tests passed`);
process.exit(fails ? 1 : 0);

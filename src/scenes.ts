/*
  The scenes of the header of Home (owner, 25 December 2026: "different from the new headers of the other pages, so that it feels powerful", made in his Google Flow, no longer by Muse).
  Every scene has two layers in public/hero: "<id>-b" is only light (rings, sparks, smoke on black) and is laid over the colour of the week, "<id>-f" is the cut-out in front. The giant word stands between them.
  They change every Monday by themselves: no scene two weeks running, four different grounds a week.
  A new scene: 1:1, "Epic funny blockbuster film still, photoreal", straight at the camera, almost black navy night, huge mint light rings, dark space above, no brand, no text. Add it to one or two pools, then run the test:
  npx esbuild scripts/test-scenes.ts --bundle --platform=node --format=esm --external:node:* --outfile=/tmp/tsc.mjs && node /tmp/tsc.mjs
*/
import { weekOf, type ChapterId } from "./heads";
/** z: how large, y: how far down, x: sideways; percentages of the width of the stage. name: for the Office, in Indonesian. */
export type SceneOf = { id: string; name: string; z?: number; y?: number; x?: number; /** where the left label stands, so that it covers no face */ t?: string };
const S = (id: string, name: string, more: Partial<SceneOf> = {}): SceneOf => ({ id, name, ...more });
const OCTO = S("octopus", "gurita", { z: 112, y: -8 }), VAULT = S("vault", "brankas terbuka", { z: 122, y: -17, t: "31%" }), CAT = S("cat", "kucing berjubah", { t: "71%" }), CREW = S("crew", "seluruh kru", { z: 116, y: -15, t: "70%" }), BIKE = S("bike", "motor melompat", { x: 1 }), BOAT = S("boat", "bebek naik speedboat", { x: 3 }), CORGI = S("corgi", "corgi pelari", { t: "40%" }), RHINO = S("rhino", "badak pesta"), GOAT = S("goat", "kambing pemecah gembok"), BILL = S("bill", "tagihan dirobek", { z: 118, y: -10 }), ELE = S("elephant", "gajah menekan tombol"), PENG = S("penguin", "penguin berjetpack", { y: -20 });
export const SCENES: Record<ChapterId, SceneOf[]> = { inside: [OCTO, VAULT, CREW, CAT], for: [BIKE, BOAT, RHINO, CORGI, PENG], why: [GOAT, BILL, CAT, RHINO, VAULT], how: [ELE, CORGI, PENG, CREW, BOAT] };
/** Deep and muted, like cloth, never like a sign (owner, 25 December 2026: "the colours stand out too much, it looks less expensive"). */
export const INKS = ["#1f4a3d", "#2a3d5c", "#5b3347", "#6b4232", "#22505a"];
const IDS: ChapterId[] = ["inside", "for", "why", "how"], mod = (n: number, l: number) => ((n % l) + l) % l;
function draw(week: number, last: Set<string>) {
  let best: SceneOf[] | null = null;
  // The first choice of every chapter moves one place a week; where two chapters want the same scene, the next free one is taken.
  const go = (k: number, got: SceneOf[]): boolean => { if (k === IDS.length) { best = got; return true; } const pool = SCENES[IDS[k]]; for (let n = 0; n < pool.length; n++) { const s = pool[mod(week + n, pool.length)]; if (last.has(s.id) || got.includes(s)) continue; if (go(k + 1, [...got, s])) return true; } return false; };
  go(0, []); return best as SceneOf[] | null;
}
export function scenesOf(now: Date): { week: number; pics: Record<ChapterId, SceneOf>; inks: Record<ChapterId, string> } {
  const week = Math.max(0, weekOf(now)); let last = new Set<string>(), got = draw(0, last)!;
  for (let w = 1; w <= week; w++) { last = new Set(got.map(s => s.id)); got = draw(w, last) ?? draw(w, new Set())!; }
  return { week, pics: Object.fromEntries(IDS.map((i, k) => [i, got[k]])) as Record<ChapterId, SceneOf>, inks: Object.fromEntries(IDS.map((i, k) => [i, INKS[mod(k + week, INKS.length)]])) as Record<ChapterId, string> };
}

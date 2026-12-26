import { weekOf } from "./heads";

/** Who stands in the ring. Every chapter has its own photo that acts out its own words, never one photo for all four (owner, 25 December 2026, 23:16), and every Monday the other set comes on.
 *  To add one: legs, arms and things that DO what the words say; `at` is width, left and top in % of the stage; look at it on the phone and the desktop. */
type Pic = { src: string; w: number; h: number; at: [number, number, number]; /** how it comes in */ way: "leap" | "walk" | "drift" | "climb"; /** from which height, in %, the ring stands in front of them: so that its cut never shows beside them */ low?: number };
export const WHO: Record<string, Pic[]> = {
  what: [{ src: "she", w: 792, h: 816, at: [89, 11.2, 2.2], way: "leap" }, { src: "pair", w: 781, h: 820, at: [81, 16.5, 2], way: "leap", low: 70 }],
  inside: [{ src: "loaded", w: 481, h: 820, at: [52, 36, 1], way: "walk" }, { src: "juggle", w: 380, h: 820, at: [39, 41.5, 0], way: "walk" }],
  why: [{ src: "float", w: 820, h: 548, at: [80, 20, 15], way: "drift", low: 68 }, { src: "mug", w: 500, h: 820, at: [46, 39.5, 11], way: "drift", low: 70 }],
  how: [{ src: "steps", w: 514, h: 820, at: [53.5, 35, 0], way: "climb", low: 100 }, { src: "hop", w: 634, h: 820, at: [70, 27, 0], way: "climb", low: 100 }],
};
/** Weeks since Monday 21 December 2026: the pictures change with them. */
export const whoIn = (id: string, now: Date) => { const p = WHO[id], n = weekOf(now); return p[((n % p.length) + p.length) % p.length]; };

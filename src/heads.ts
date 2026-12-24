/*
  The pictures of the guide at the top of Home change every Monday by themselves (owner, 24 December 2026: "so it does not get boring, and not only people").
  Four chapters, each with a pool of its own that fits what the chapter says. The pools have 7, 8, 9 and 11 places, so the same four meet again only after thousands of weeks.
  Real photos we may use (Unsplash licence): cut-outs, or a photo in a shape. Never a brand, a meal, or something that looks like an offer.
  To add one: put it in a pool, look at it on the phone and the desktop, light and dark, and run the test: npx esbuild scripts/test-heads.ts --bundle --platform=node --format=esm --external:node:* --outfile=/tmp/th.mjs && node /tmp/th.mjs
*/
export type Head = { id: string; src: string; /** a person or people */ who?: boolean; /** a photo stands in a shape; without one it is a cut-out */ shape?: "coin" | "arch" | "tag" | "ticket"; /** which part of the photo */ at?: string; /** how a cut-out stands: low and wide, or in the air */ lie?: "wide" | "air"; /** months (1 to 12) in which it fits */ only?: number[] };
const cut = (id: string, more: Partial<Head> = {}): Head => ({ id, src: `/guide/cut/${id}.webp`, ...more }), old = (id: string): Head => ({ id, src: `/guide/${id}.webp`, who: true });
const photo = (id: string, file: string, shape: NonNullable<Head["shape"]>, at = "50% 50%", more: Partial<Head> = {}): Head => ({ id, src: `/photos/${file}.jpg`, shape, at, ...more });
const PIGGY = photo("piggy", "1607863680198-23d4b2565df0", "coin", "72% 50%"), JAR = photo("jar", "1633158829875-e5316a358c6f", "arch", "76% 50%"), CRAYONS = photo("crayons", "1694390187432-25f23879c838", "ticket"), POST = photo("postbox", "1615288686608-9eccacbe8b52", "arch", "14% 40%"), HOUSES = photo("houses", "1693611596653-c73231aefd85", "ticket", "60% 40%"), STREET = photo("street", "1659647475972-22674b51e9aa", "arch", "30% 50%"), PLAY = photo("playground", "1729147947344-865151ce9abf", "coin", "50% 60%"), MUG = photo("mug", "1790364368906-4994bf7a3964", "coin", "56% 60%", { only: [10, 11, 12, 1, 2, 3] }), READERS = photo("readers", "1764173039117-e1ef87b26ec4", "arch", "50% 40%", { who: true }), TOOLS = photo("tools", "1426927308491-6380b6a9936f", "tag", "50% 40%"), PENS = photo("pens", "1541018939203-36eeab6d5721", "tag"), STATION = photo("station", "1684934899514-772e03714de5", "coin", "50% 30%"), LIBRARY = photo("library", "1771325650489-a41d05192c18", "ticket"), PARK = photo("park", "1759678595341-fb3d4412c55b", "arch", "60% 60%", { only: [4, 5, 6, 7, 8, 9] });
const GIFTS = [11, 12];
export const POOLS: Record<"inside" | "for" | "why" | "how", Head[]> = {
  inside: [PIGGY, old("inside"), cut("popcorn", { lie: "air" }), CRAYONS, cut("hoodie", { who: true }), TOOLS, JAR],
  for: [cut("corgi"), PLAY, old("for"), cut("case", { lie: "air" }), STREET, cut("jump", { who: true }), STATION, PARK],
  why: [cut("gift", { lie: "air", only: GIFTS }), MUG, old("why"), LIBRARY, cut("corgi2", { lie: "wide" }), POST, cut("wow", { who: true }), READERS, cut("gifts", { lie: "wide", only: GIFTS })],
  how: [HOUSES, old("how"), PENS, cut("corgi2", { lie: "wide" }), STATION, cut("hoodie", { who: true }), POST, cut("popcorn", { lie: "air" }), STREET, cut("wow", { who: true }), PLAY],
};
/** The four grounds change places too. */
export const GROUNDS = ["#b9ead4", "#ffd073", "#f8dfc8", "#a9dcf0"];
export type ChapterId = keyof typeof POOLS;
const IDS: ChapterId[] = ["inside", "for", "why", "how"], DAY = 864e5;
/** Weeks counted from Monday 21 December 2026, by the calendar in London. */
export function weekOf(now: Date): number { const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(now).split("-").map(Number); return Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(2026, 11, 21)) / (7 * DAY)); }
const mod = (n: number, l: number) => ((n % l) + l) % l;
function draw(week: number, last: Set<string>): Record<ChapterId, Head> {
  const month = new Date(Date.UTC(2026, 11, 24) + week * 7 * DAY).getUTCMonth() + 1, out = {} as Record<ChapterId, Head>, used = new Set<string>(); let people = 0;
  for (const [k, id] of IDS.entries()) {
    const pool = POOLS[id]; let pick: Head | undefined;
    // One place further every week. What stands elsewhere this week, stood anywhere last week, is out of season or would be the third with people is passed over.
    for (let n = 0; n < pool.length && !pick; n++) { const h = pool[mod(week + k * 2 + n, pool.length)]; if (used.has(h.id) || last.has(h.id) || (h.only && !h.only.includes(month)) || (h.who && people >= 2)) continue; pick = h; }
    pick ??= pool.find(h => !used.has(h.id) && !last.has(h.id) && !h.only)!; out[id] = pick; used.add(pick.id); if (pick.who) people++;
  }
  return out;
}
/** The four pictures of a week and their grounds. The weeks are worked out from the first one on, so that no picture stands there two weeks running. */
export function headsOf(now: Date): { week: number; pics: Record<ChapterId, Head>; grounds: Record<ChapterId, string> } {
  const week = weekOf(now); let last = new Set<string>(), pics = draw(week, last);
  for (let w = 0; w <= week; w++) { pics = draw(w, last); last = new Set(IDS.map(i => pics[i].id)); }
  return { week, pics, grounds: Object.fromEntries(IDS.map((i, k) => [i, GROUNDS[mod(k + week, 4)]])) as Record<ChapterId, string> };
}

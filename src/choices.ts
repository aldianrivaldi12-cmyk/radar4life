import { type Item, effectiveType } from "./lib";
import { cat6Of, isFamilyItem } from "./categories";

// The one set of choices people see, the same words in the same order on Home and on the list page.
export type Pick = { id: string; label: string; query: string; test: (i: Item) => boolean };
export const PICKS: readonly Pick[] = [
  { id: "all", label: "Everything", query: "", test: () => true },
  { id: "free", label: "Free", query: "type=free", test: i => effectiveType(i) === "free" },
  { id: "deals", label: "Deals", query: "type=deals", test: i => effectiveType(i) === "deals" },
  { id: "kids", label: "Kids", query: "tag=family", test: isFamilyItem },
  { id: "classes", label: "Classes and sport", query: "cat=sessions", test: i => cat6Of(i) === "sessions" },
  { id: "daysout", label: "Days out", query: "cat=tickets", test: i => cat6Of(i) === "tickets" },
  { id: "places", label: "Places to visit", query: "cat=places", test: i => cat6Of(i) === "places" },
  { id: "food", label: "Food", query: "cat=food", test: i => cat6Of(i) === "food" },
  { id: "shops", label: "Shops", query: "cat=shops", test: i => cat6Of(i) === "shops" },
];
export const pickHref = (id: string) => { const q = PICKS.find(p => p.id === id)?.query; return q ? `/radar?${q}` : "/radar"; };

/** Categories take turns, food last in each round, so a list opens with the range of what is out there. Order inside a category is kept. */
export function takeTurns(items: Item[]): Item[] {
  const lanes = new Map<string, Item[]>();
  for (const i of items) { const c = cat6Of(i), l = lanes.get(c); if (l) l.push(i); else lanes.set(c, [i]); }
  const order = [...lanes.entries()].sort((a, b) => Number(a[0] === "food") - Number(b[0] === "food")).map(x => x[1]);
  const out: Item[] = [];
  for (let k = 0; out.length < items.length; k++) for (const l of order) if (l[k]) out.push(l[k]);
  return out;
}

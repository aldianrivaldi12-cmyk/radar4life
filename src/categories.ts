// Canonical 6-category taxonomy + `family` tag (Step 2).
// Shared between src/ and worker/ so existing D1 rows map cleanly without altering D1 schema.

import { EATERY, forChildren, shelf } from "./shelf";

export type Cat6 = "places" | "sessions" | "food" | "shops" | "tickets" | "money";

export type Cat6Meta = {
  id: Cat6;
  label: string;
  short: string;
  blurb: string;
  tone: string;
  to: string;
};

export const CAT6_LIST: readonly Cat6Meta[] = [
  { id: "places", label: "Free places & days out", short: "Places & days out", blurb: "Museums, galleries, parks, libraries and free stops", tone: "lilac", to: "/radar?cat=places" },
  { id: "sessions", label: "Free & cheap sessions", short: "Sessions", blurb: "Sport, community groups, classes and workshops", tone: "violet", to: "/radar?cat=sessions" },
  { id: "food", label: "Food & drink offers", short: "Food & drink", blurb: "Supermarket deals, kids eat free, cafés and surplus food", tone: "amber", to: "/radar?cat=food" },
  { id: "shops", label: "Shops & online deals", short: "Shops & deals", blurb: "Sales, voucher codes, samples, fashion, home and tech", tone: "sand", to: "/online?cat=shops" },
  { id: "tickets", label: "Tickets & attractions", short: "Tickets & days out", blurb: "Cinema, theatre, gigs and cheaper attraction entry", tone: "teal", to: "/radar?cat=tickets" },
  { id: "money", label: "Money help", short: "Money help", blurb: "Bills, social tariffs, travel, fuel and official entitlements", tone: "sky", to: "/savings" },
] as const;

export const CAT6_IDS: readonly Cat6[] = CAT6_LIST.map(c => c.id);
export const CAT6_MAP: Record<Cat6, Cat6Meta> = Object.fromEntries(CAT6_LIST.map(c => [c.id, c])) as Record<Cat6, Cat6Meta>;

export function isCat6(v: string): v is Cat6 {
  return (CAT6_IDS as readonly string[]).includes(v);
}

const FOOD_RE = /\b(eat|meal|food|caf[eé]|restaurant|breakfast|lunch|dinner|pizza|burger|coffee|drink|taco|supermarket|grocery|bakery)\b/i;
const TICKET_RE = /\b(ticket|cinema|film|movie|theatre|theater|opera|concert|gig|show|zoo|theme park|attraction|palace|castle|garden entry|pleasure beach|legoland|alton towers|paultons|london eye|tussauds|sea life|i360|pier)\b/i;
const SESSION_RE = /\b(session|class|swim|gym|yoga|pilates|run(ning)?|walk|fitness|sport|club|workshop|craft|story|drop[- ]?in|volunteer|colouring|sketching|book chat|book club)\b/i;
const PLACE_RE = /\b(museum|galler|librar|park|fridge|book ?(swap|exchange|share)|give box|free entry|free admission|free display|exhibition)\b/i;

export type CatLike = {
  category: string;
  source?: string;
  type?: string;
  title?: string;
  valueLabel?: string;
  placeName?: string;
  online?: boolean | number;
};

export function isFamilyItem(i: CatLike): boolean {
  return forChildren(i);
}

export function cat6Of(i: CatLike): Cat6 {
  const c = shelf(i);
  if (isCat6(c)) return c;
  const text = `${i.title ?? ""} ${i.valueLabel ?? ""}`;
  if (c === "food" || c === "supermarket") return "food";
  if (c === "shopping" || c === "fashion" || c === "beauty" || c === "home" || c === "tech" || c === "freebies") return "shops";
  if (c === "tickets") return "tickets";
  if (c === "bills" || c === "travel" || c === "fuel") return "money";
  if (c === "services") return "shops"; // a free car check, a haircut: a shop does it, it is no help with a bill
  if (i.source === "openactive") return "sessions";
  if (c === "community") {
    if (i.source === "osm" || PLACE_RE.test(text)) return "places";
    return "sessions";
  }
  if (c === "family") {
    if (FOOD_RE.test(text) || EATERY.test(i.placeName ?? "") || /\bkids main\b/i.test(text)) return "food";
    if (TICKET_RE.test(text)) return "tickets";
    if (SESSION_RE.test(text)) return "sessions";
    if (PLACE_RE.test(text)) return "places";
    return i.online ? "shops" : "places";
  }
  if (c === "entertainment") {
    if (i.source === "osm" || (i.type === "free" && /\bfree (entry|admission|display)\b/i.test(text))) return "places";
    if (SESSION_RE.test(text) && !TICKET_RE.test(text)) return "sessions";
    if (TICKET_RE.test(text) || i.online) return "tickets";
    return "places";
  }
  return "places";
}

// Legacy 15-category URL query -> canonical 6-category + optional family tag.
const LEGACY_MAP: Record<string, { cat: Cat6 | "all"; family?: boolean }> = {
  food: { cat: "food" },
  supermarket: { cat: "food" },
  shopping: { cat: "shops" },
  fashion: { cat: "shops" },
  beauty: { cat: "shops" },
  home: { cat: "shops" },
  tech: { cat: "shops" },
  freebies: { cat: "shops" },
  tickets: { cat: "tickets" },
  bills: { cat: "money" },
  travel: { cat: "money" },
  fuel: { cat: "money" },
  services: { cat: "shops" },
  entertainment: { cat: "places" },
  community: { cat: "sessions" },
  family: { cat: "all", family: true },
};

export function resolveLegacyCat(raw: string): { cat: Cat6 | "all" | "students"; family: boolean; redirected: boolean } {
  const k = raw.toLowerCase().trim();
  if (!k || k === "all") return { cat: "all", family: false, redirected: false };
  if (k === "students") return { cat: "students", family: false, redirected: false };
  if (isCat6(k)) return { cat: k, family: false, redirected: false };
  const mapped = LEGACY_MAP[k];
  if (mapped) return { cat: mapped.cat, family: !!mapped.family, redirected: true };
  return { cat: "all", family: false, redirected: false };
}

// Expand a canonical Cat6 (or legacy category) into all DB category values that may hold matching rows.
const DB_EXPAND: Record<Cat6, string[]> = {
  places: ["places", "entertainment", "community", "family"],
  sessions: ["sessions", "community", "entertainment", "family"],
  food: ["food", "supermarket", "family"],
  shops: ["shops", "shopping", "fashion", "beauty", "home", "tech", "freebies", "family", "entertainment", "services"],
  tickets: ["tickets", "entertainment", "family", "travel"],
  money: ["money", "bills", "travel", "fuel"],
};

export function expandCatsForDb(cats: string[]): string[] {
  const out = new Set<string>();
  for (const c of cats) {
    const k = c.toLowerCase().trim();
    if (!k) continue;
    if (isCat6(k)) for (const x of DB_EXPAND[k]) out.add(x);
    else out.add(k);
  }
  return [...out];
}

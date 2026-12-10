export type City = { slug: string; name: string; lat: number; lng: number };
export const CITIES: City[] = [
  { slug: "brighton", name: "Brighton", lat: 50.8225, lng: -0.1372 },
  { slug: "london", name: "London", lat: 51.5072, lng: -0.1276 },
  { slug: "manchester", name: "Manchester", lat: 53.4808, lng: -2.2426 },
  { slug: "birmingham", name: "Birmingham", lat: 52.4862, lng: -1.8904 },
  { slug: "bristol", name: "Bristol", lat: 51.4545, lng: -2.5879 },
  { slug: "leeds", name: "Leeds", lat: 53.8008, lng: -1.5491 },
  { slug: "liverpool", name: "Liverpool", lat: 53.4084, lng: -2.9916 },
  { slug: "glasgow", name: "Glasgow", lat: 55.8642, lng: -4.2518 },
  { slug: "edinburgh", name: "Edinburgh", lat: 55.9533, lng: -3.1883 },
  { slug: "cardiff", name: "Cardiff", lat: 51.4816, lng: -3.1791 },
];
export const cityFor = (path: string) => CITIES.find(c => path.replace(/\/+$/, "") === "/" + c.slug) ?? null;

// Search-friendly landing pages: /brighton/free, /manchester/deals. Same live radar, opened on one kind of offer.
export const TOPICS = ["free", "deals", "events", "clearance"] as const;
export const TOPIC_TEXT: Record<string, { h1: (c: string) => string; desc: (c: string) => string; intro: (c: string) => string }> = {
  free: { h1: c => `Free things to do in ${c} today`, desc: c => `Free events, sessions, samples and freebies in and around ${c}, live on a radar. Every offer shows its source and when it was last checked.`, intro: c => `Free things in and around ${c} that are on now or starting soon.` },
  deals: { h1: c => `Deals and cheap offers in ${c} today`, desc: c => `Cheap deals and offers in and around ${c}: set menus, meal deals and discounts, live on a radar with the source shown on each.`, intro: c => `Deals and cheap offers near ${c} that are live right now.` },
  events: { h1: c => `Free and cheap events in ${c} this week`, desc: c => `Free and cheap events in and around ${c} this week, from community sessions to markets, with the date, place and source shown.`, intro: c => `Events in and around ${c} that are free or cheap.` },
  clearance: { h1: c => `Clearance and sale offers in ${c}`, desc: c => `Clearance and sale offers in shops around ${c}, live on a radar with the discount, the shop and the last check shown.`, intro: c => `Shops around ${c} with clearance and sale prices on now.` },
};
export const cityTopic = (path: string) => {
  const [, a, b] = path.replace(/\/+$/, "").split("/");
  const city = CITIES.find(c => c.slug === a);
  return city && (TOPICS as readonly string[]).includes(b) ? { city, topic: b } : null;
};

// One real photo per city page header (Unsplash licence). Cities without a confident match show no photo.
export const CITY_PHOTOS: Record<string, { id: string; by: string; user: string }> = {
  brighton: { id: "1763236606698-931549215a5c", by: "@tanyabarrow", user: "tanyabarrow" },
  london: { id: "1744871618335-64483938455f", by: "Jonny Pettman", user: "jonny_pettman" },
  manchester: { id: "1700083040406-46bfbce15c66", by: "Winston Tjia", user: "winstontjia" },
  birmingham: { id: "1795528101981-ad7f7732f7d4", by: "Miles Hill", user: "mileshillk" },
  liverpool: { id: "1790440353032-bd59c9727405", by: "Tino Chinyandura", user: "tinochinyandura" },
  glasgow: { id: "1593517396463-fed24592c65e", by: "Adam Marikar", user: "adammarikar" },
  edinburgh: { id: "1569271726612-dabfbb0364d0", by: "Julia Solonina", user: "julie_soul" },
  cardiff: { id: "1600370421022-a46e01c33f95", by: "Callum Blacoe", user: "blayco" },
};

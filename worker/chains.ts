// National chains whose offer runs in their branches, so it can be shown at the NEAREST branch in any UK town, not only in one city.
// Rules: (1) only offers read on the company's own page, with that page as the link and the day we read it; (2) never a stock-dependent or one-branch offer;
// (3) an offer with no end date goes quiet 21 days after its last check. The checker opens these pages too: what it sees renews the date by itself (`Mark`).
//     Pages that turn robots away (ODEON) need a person: the Office warns 5 days ahead. Read the page again, then change `checked`.
// Branch locations come from OpenStreetMap (ODbL, credited in the footer).
export type Chain = { key: string; name: string; site: string; category: "food" | "supermarket" | "family" | "tickets" | "home"; osm: string[]; /** read box by box: too many branches, or a name the map server cannot look up fast */ big?: true };
export type ChainOffer = { chain: string; title: string; kind: "free" | "deals"; label: string; url: string; checked: string; from?: string; until?: string; notNear?: Spot[]; /** hidden after this day, because the company gives no end date itself */ quiet?: string };
type Spot = [lat: number, lng: number, km: number];

// Exact names, not patterns: the public map servers are often overloaded and answer these quickly.
const shop = (...brands: string[]) => brands.map(b => `nwr["brand"="${b}"]["shop"~"^(supermarket|convenience)$"]`);
const eat = (...names: string[]) => names.flatMap(n => [`nwr["brand"="${n}"]["amenity"]`, `nwr["name"="${n}"]["amenity"]`]);
const pub = (brand: string) => [`nwr["amenity"~"^(pub|restaurant|bar)$"]["brand"="${brand}"]`, `nwr["amenity"~"^(pub|restaurant|bar)$"]["operator"="${brand}"]`];

export const CHAINS: Chain[] = [
  { key: "aldi", big: true, name: "Aldi", site: "https://www.aldi.co.uk/", category: "supermarket", osm: shop("Aldi") },
  { key: "lidl", big: true, name: "Lidl", site: "https://www.lidl.co.uk/", category: "supermarket", osm: shop("Lidl") },
  { key: "tesco", big: true, name: "Tesco", site: "https://www.tesco.com/", category: "supermarket", osm: shop("Tesco", "Tesco Extra", "Tesco Express", "Tesco Superstore") },
  { key: "morrisons", name: "Morrisons", site: "https://www.morrisons.com/", category: "supermarket", osm: [`nwr["brand"="Morrisons"]["shop"="supermarket"]`] },
  { key: "asda", name: "Asda", site: "https://www.asda.com/", category: "supermarket", osm: [`nwr["brand"="Asda"]["shop"="supermarket"]`, `nwr["brand"="ASDA"]["shop"="supermarket"]`] },
  { key: "sainsburys", big: true, name: "Sainsbury's", site: "https://www.sainsburys.co.uk/", category: "supermarket", osm: [`nwr["brand"="Sainsbury's"]["shop"="supermarket"]`] },
  { key: "pret", big: true, name: "Pret A Manger", site: "https://www.pret.co.uk/", category: "food", osm: eat("Pret A Manger", "Pret a Manger") },
  { key: "pizzaexpress", name: "PizzaExpress", site: "https://www.pizzaexpress.com/", category: "food", osm: eat("PizzaExpress", "Pizza Express") },
  { key: "bella", name: "Bella Italia", site: "https://www.bellaitalia.co.uk/", category: "family", osm: eat("Bella Italia") },
  { key: "iguanas", name: "Las Iguanas", site: "https://www.iguanas.co.uk/", category: "food", osm: eat("Las Iguanas") },
  { key: "odeon", big: true, name: "ODEON", site: "https://www.odeon.co.uk/", category: "tickets", osm: [`nwr["amenity"="cinema"]["name"~"^odeon",i]`] },
  { key: "showcase", name: "Showcase", site: "https://www.showcasecinemas.co.uk/", category: "tickets", osm: [`nwr["amenity"="cinema"]["name"~"showcase",i]`, `nwr["amenity"="cinema"]["brand"~"^showcase",i]`] },
  { key: "tgi", name: "TGI Fridays", site: "https://www.tgifridays.co.uk/", category: "family", osm: eat("TGI Fridays", "TGI Friday's", "T.G.I. Friday's", "TGI Friday’s", "Fridays") },
  { key: "turtlebay", name: "Turtle Bay", site: "https://turtlebay.co.uk/", category: "family", osm: eat("Turtle Bay") },
  { key: "ask", name: "ASK Italian", site: "https://www.askitalian.co.uk/", category: "family", osm: eat("ASK Italian", "Ask Italian", "ASK") },
  { key: "hungryhorse", big: true, name: "Hungry Horse", site: "https://www.hungryhorse.co.uk/", category: "family", osm: pub("Hungry Horse") },
  { key: "sizzling", name: "Sizzling Pubs", site: "https://www.sizzlingpubs.co.uk/", category: "family", osm: pub("Sizzling Pubs") },
  { key: "harvester", big: true, name: "Harvester", site: "https://www.harvester.co.uk/", category: "family", osm: pub("Harvester") },
  { key: "ikea", name: "IKEA", site: "https://www.ikea.com/gb/en/", category: "family", osm: [`nwr["brand"="IKEA"]["shop"="furniture"]`] },
  { key: "yo", name: "YO! Sushi", site: "https://yosushi.com/", category: "food", osm: eat("YO! Sushi", "Yo! Sushi", "YO!", "Yo Sushi") },
  { key: "gails", big: true, name: "GAIL's", site: "https://gails.com/", category: "food", osm: [`nwr["brand"~"^gail'?s",i]["shop"="bakery"]`, `nwr["name"~"^gail'?s( bakery)?$",i]["amenity"="cafe"]`, `nwr["name"~"^gail'?s( bakery)?$",i]["shop"="bakery"]`] },
];

// Branches the company's own page leaves out of its kids offer (read 22 Dec 2026).
const PARCS: Spot[] = [[54.6351, -2.6534, 3], [51.1873, -2.2314, 3], [53.167, -1.0567, 3], [52.0235, -0.5316, 3], [52.3926, 0.6441, 3]]; // Center Parcs
export const KIDS_NOT_AT: Record<string, Spot[]> = {
  bella: [...PARCS, [52.4792, -1.9004, 0.4], [55.9503, -3.1878, 0.2], [51.5113, -0.1265, 0.8], [51.5127, -0.1876, 0.3], [51.5152, -0.1741, 0.2], [51.4931, -0.1766, 0.2]],
  iguanas: PARCS,
};

// YO! leaves these restaurants out of its student discount, and every kiosk inside a Tesco (its own page, read 24 Dec 2026).
const YO_NOT_AT: Spot[] = [
  [51.4695, -0.4535, 3], [57.1437, -2.0977, 3], [51.1377, 0.8773, 3], [54.599, -5.9256, 3], [52.4778, -1.8985, 0.25], [51.9009, -2.0752, 3], [50.7239, -3.5289, 3], [55.8763, -4.3655, 2], [51.4105, -0.3035, 2], [53.7964, -1.5436, 1], [52.0425, -0.7573, 3], [52.952, -1.1457, 2], [50.9036, -1.4076, 3],
  // kiosks and unnamed map points outside a town centre: not sure they take part, so we do not say so
  [52.9774, -1.3078, 1], [52.926, -1.2133, 1], [52.9087, -1.2558, 1], [52.899, -1.2678, 1], [53.9222, -1.0777, 1], [51.7762, -0.2203, 1], [53.0462, -2.9873, 1], [51.4167, -2.5014, 1], [50.7112, -1.143, 1], [52.5211, -1.9909, 1], [55.9546, -4.0231, 1], [55.94, -4.3145, 1], [51.6083, -0.0021, 1], [52.4844, -0.6866, 1], [54.7163, -5.814, 1], [54.6195, -5.8582, 1], [53.5835, -2.5353, 1],
];
const VEG = "https://www.aldipresscentre.co.uk/product-news/aldi-announces-festive-super-six-deal-and-christmas-dinner-for-just-1-36-per-person-cheaper-than-any-other-supermarket/";
export const OFFERS: ChainOffer[] = [
  { chain: "aldi", title: "Christmas veg 1p: carrots 1kg, parsnips and sprouts 500g (max 4 each)", kind: "deals", label: "Veg 1p each", url: VEG, until: "2026-12-24", checked: "2026-12-21" },
  { chain: "lidl", title: "Christmas veg 1p: carrots 1kg, parsnips and sprouts 500g, swede (max 4 each)", kind: "deals", label: "Veg 1p each", url: "https://www.lidl.co.uk/c/store/pick-of-the-week/a10089839", until: "2026-12-23", checked: "2026-12-21" },
  { chain: "morrisons", title: "Christmas veg 1p with More Card: carrots 1kg, parsnips and sprouts 500g, swede (max 6 each)", kind: "deals", label: "Veg 1p, More Card", url: "https://www.morrisons-corporate.com/media-centre/corporate-news/christmas-dinner-just-got-cheaper-morrisons-slashes-prices-on-four-british-festive-veg-favourites-to-just-1p/", until: "2026-12-27", checked: "2026-12-21" },
  { chain: "asda", title: "Christmas veg 7p: potatoes 2kg, carrots 1kg, parsnips and sprouts 500g, broccoli 360g", kind: "deals", label: "Veg 7p each", url: "https://corporate.asda.com/newsroom/2026/10/12/asda-to-offer-uks-lowest-priced-christmas-veg-at-just-7p-per-pack", until: "2026-12-24", checked: "2026-12-21" },
  { chain: "asda", title: "7 for £10 frozen party food", kind: "deals", label: "7 for £10", url: "https://corporate.asda.com/newsroom/2026/10/16/asdas-viral-7-for-10-party-food-deal-is-back", until: "2026-12-31", checked: "2026-12-10" },
  { chain: "sainsburys", title: "Festive vegetables 8p each with Nectar", kind: "deals", label: "Veg 8p, Nectar", url: "https://corporate.sainsburys.co.uk/news/press-releases/sainsbury-s-unwraps-great-christmas-value-with-13-off-british-turkey-and-festive-veg-for-8p-with-nectar/", until: "2026-12-24", checked: "2026-12-10" },
  { chain: "sainsburys", title: "Own-brand party food 3 for 2 with Nectar", kind: "deals", label: "3 for 2, Nectar", url: "https://corporate.sainsburys.co.uk/news/press-releases/sainsbury-s-launches-3-for-2-on-own-brand-party-food-with-nectar-prices/", until: "2026-12-31", checked: "2026-12-10" },
  { chain: "tesco", title: "Lunch Meal Deal £3.85 with Clubcard (£4.25 without)", kind: "deals", label: "£3.85 Clubcard", url: "https://www.tesco.com/shop/en-GB/browse/groceries-and-essentials/fresh-food/chilled-soup-sandwiches-and-salad-pots/lunch-meal-deals", until: "2027-05-09", checked: "2026-12-10" },
  { chain: "pret", title: "50p off a hot drink with your own reusable cup", kind: "deals", label: "50p off", url: "https://www.pret.co.uk/en-GB/sustainability", checked: "2026-12-22" },
  { chain: "gails", title: "20p off a takeaway drink with your own reusable cup", kind: "deals", label: "20p off", url: "https://gails.com/pages/faqs", checked: "2026-12-22" },
  { chain: "pizzaexpress", title: "25% off the bill for students, Sunday to Friday, dine in", kind: "deals", label: "25% off students", url: "https://www.pizzaexpress.com/student", checked: "2026-12-22" },
  { chain: "yo", title: "25% off the bill for students, minimum spend £15", kind: "deals", label: "25% off students", url: "https://yosushi.com/restaurants/offers/student-discount", checked: "2026-12-24", notNear: YO_NOT_AT },
  { chain: "iguanas", title: "2 for £13 classic cocktails, all day (18+)", kind: "deals", label: "2 for £13", url: "https://www.iguanas.co.uk/restaurants/brighton/book-now/", checked: "2026-12-22" },
  { chain: "iguanas", title: "Kids under 12 eat free with an adult main (claim in the app)", kind: "free", label: "Free kids meal", url: "https://www.iguanas.co.uk/kids", checked: "2026-12-22", notNear: KIDS_NOT_AT.iguanas },
  { chain: "bella", title: "Kids eat free every day to 3 January, one per adult main", kind: "free", label: "Free kids meal", url: "https://www.bellaitalia.co.uk/kids", from: "2026-12-18", until: "2027-01-03", checked: "2026-12-22", notNear: KIDS_NOT_AT.bella },
  { chain: "bella", title: "Kids eat free Sunday to Thursday, one per adult main (not in school holidays)", kind: "free", label: "Free kids meal", url: "https://www.bellaitalia.co.uk/kids", from: "2027-01-05", checked: "2026-12-22", notNear: KIDS_NOT_AT.bella },
  { chain: "ask", title: "Kids eat free until Christmas Eve (ASK Perks app)", kind: "free", label: "Free kids meal", url: "https://www.askitalian.co.uk/offers/kids-eat-free", until: "2026-12-24", checked: "2026-12-14" },
  { chain: "tgi", title: "Free kids main with a full-price adult main (Stripes Rewards, age 12 and under)", kind: "free", label: "Free kids main", url: "https://www.tgifridays.co.uk/promotions/kids-eat-free", quiet: "2027-01-03", checked: "2026-12-22" },
  { chain: "turtlebay", title: "Free kids main and pudding when an adult spends £15 (code in the app)", kind: "free", label: "Free kids meal", url: "https://turtlebay.co.uk/bay-club-terms", checked: "2026-12-22" },
  { chain: "hungryhorse", title: "Kids eat for £1 every Monday, with a paying adult", kind: "deals", label: "Kids £1 Mondays", url: "https://www.hungryhorse.co.uk/deals/family-meal-deal", checked: "2026-12-24" },
  { chain: "sizzling", title: "Kids meal £1 with an adult main, Monday to Friday", kind: "deals", label: "Kids £1", url: "https://www.sizzlingpubs.co.uk/offers/kids-eat-for-1pound", checked: "2026-12-24" },
  { chain: "harvester", title: "Kids eat for £1 with a full-price adult main (voucher in the app)", kind: "deals", label: "Kids £1", url: "https://www.harvester.co.uk/offers/kidspound", from: "2026-12-27", until: "2027-01-03", checked: "2026-12-14" },
  { chain: "ikea", title: "Kids meals from 95p in the IKEA restaurant", kind: "deals", label: "Kids from 95p", url: "https://www.ikea.com/gb/en/food/", checked: "2026-12-24" },
  { chain: "odeon", title: "Monday tickets from £4.50 with free ODEON Extras (price differs by cinema)", kind: "deals", label: "From £4.50 Mondays", url: "https://www.odeon.co.uk/privacy-and-legal/saver-mondays-and-discounted-extras-tickets/", checked: "2026-12-24" },
  { chain: "showcase", title: "Any film from £4.99 on Mondays with free Insider sign-up (not bank holidays)", kind: "deals", label: "From £4.99 Mondays", url: "https://www.showcasecinemas.co.uk/saver-monday-faqs", checked: "2026-12-22", notNear: [[52.92, -1.47, 8]] },
];

const DAY = 86400, QUIET_AFTER = 21 * DAY;
const at = (d: string, end = false) => Date.parse(d + (end ? "T23:59:59Z" : "T00:00:00Z")) / 1000;
export type LiveOffer = ChainOffer & { no: number; startAt: number; endAt: number; officialEndAt: number | null; checkedAt: number };
/** A steady number for each offer, so a saved card still finds it after the list changes. */
export const offerNo = (o: ChainOffer) => { let h = 7; for (const ch of `${o.chain}:${o.title}`) h = (h * 31 + ch.charCodeAt(0)) % 8999; return h + 1; };
/** What the checker last saw on the offer's own page: renewed when seen, taken off the radar when missing or gone twice. */
export type Mark = { okAt: number | null; bad: number };
export type Marks = Map<number, Mark>;
export const WARN_DAYS = 5;
export function liveOffers(now: number, marks?: Marks): LiveOffer[] {
  return OFFERS.map(o => { const no = offerNo(o), checkedAt = Math.max(at(o.checked), Math.min(marks?.get(no)?.okAt ?? 0, now)), officialEndAt = o.until ? at(o.until, true) : null; return { ...o, no, checkedAt, officialEndAt, startAt: o.from ? at(o.from) : at(o.checked), endAt: officialEndAt ?? (o.quiet ? at(o.quiet, true) : checkedAt + QUIET_AFTER) }; })
    .filter(o => o.startAt <= now && o.endAt > now && (marks?.get(o.no)?.bad ?? 0) < 2);
}
/** Offers that go quiet within a few days only because nobody read the page again. A date the company gave is not a problem. */
export const goingQuiet = (now: number, marks?: Marks, days = WARN_DAYS) => liveOffers(now, marks).filter(o => o.officialEndAt == null && !o.quiet && o.endAt < now + days * DAY);
// One number holds both the offer and the branch: 7 000 000 000 000 + offer * 100 000 000 + branch.
export const BASE = 7e12, STEP = 1e8;
export const branchItemId = (no: number, branch: number) => BASE + no * STEP + branch;
export const readBranchItemId = (id: number) => (id > BASE && id < BASE + 1e12 ? { no: Math.floor((id - BASE) / STEP), branch: (id - BASE) % STEP } : null);

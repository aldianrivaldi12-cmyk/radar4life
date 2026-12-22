// Kids eat free or cheap: only offers read on the company's own pages (or re-checked there by us), each with its link.
// To update: change the terms, set `checked`, and push `until` forward. An offer past `until` disappears by itself,
// so a page that nobody maintains goes quiet instead of showing old offers.
export type KidDeal = {
  id: string; place: string; price: "Free" | "£1" | "95p";
  days: number[];        // 0 = Sunday ... 6 = Saturday
  from?: string; to?: string; // only between these dates (YYYY-MM-DD)
  until: string;         // hide after this date unless re-checked
  deal: string; note: string; url: string; checked: string;
  noSearch?: boolean;    // no branch search (not a single chain)
  chain?: string;        // its key in worker/chains.ts, so the page can name the nearest branch
  few?: boolean;         // a small chain in a few cities only: never said to be "in" a town
  site?: string;         // the company's website, when it is not simply the front page of `url`'s domain
};
const ALL = [0, 1, 2, 3, 4, 5, 6];
const RECHECK = "2027-01-31";
export const KID_DEALS: KidDeal[] = [
  { id: "morrisons", chain: "morrisons", place: "Morrisons Café", price: "Free", days: ALL, until: RECHECK, deal: "Free kids meal with an adult main of £5 or more", note: "Under 16s, with a kids drink. The adult orders from the Breakfasts or Classics menu. Not every store has a café.", url: "https://www.morrisons.com/terms/kids-eat-free-t-and-cs", site: "https://www.morrisons.com/", checked: "2026-12-22" },
  { id: "morrisons-kelloggs", chain: "morrisons", place: "Morrisons Café", price: "Free", days: ALL, from: "2026-12-21", to: "2026-12-31", until: "2026-12-31", deal: "Free cereal and fruit in the school holidays", note: "Ask for a Kellogg's breakfast. While stocks last.", site: "https://www.morrisons.com/", url: "https://www.morrisons-corporate.com/media-centre/corporate-news/breakfasts-for-every-break-morrisons-partners-with-kelloggs-to-extend-popular-breakfast-club-for-every-school-holiday/", checked: "2026-12-14" },
  { id: "turtlebay", chain: "turtlebay", place: "Turtle Bay", price: "Free", days: ALL, until: RECHECK, deal: "Free kids main and pudding when an adult spends £15 or more", note: "One child per adult. Dine in, code in the app. Not on event days.", url: "https://turtlebay.co.uk/bay-club-terms", checked: "2026-12-22" },
  { id: "lasiguanas", chain: "iguanas", place: "Las Iguanas", price: "Free", days: ALL, until: RECHECK, deal: "Kids eat free with an adult main", note: "Under 12s, one per adult. Claim it in the app. Not on event days at some branches, such as Cardiff and The O2.", url: "https://www.iguanas.co.uk/kids", checked: "2026-12-22" },
  { id: "bella-xmas", chain: "bella", place: "Bella Italia", price: "Free", days: ALL, from: "2026-12-18", to: "2027-01-03", until: "2027-01-03", deal: "Free three-course kids meal and drink with each adult main", note: "Dine in. Every day until 3 January, some central branches left out.", url: "https://www.bellaitalia.co.uk/kids", checked: "2026-12-22" },
  { id: "bella", chain: "bella", place: "Bella Italia", price: "Free", days: [0, 1, 2, 3, 4], from: "2027-01-05", until: RECHECK, deal: "Kids eat free Sunday to Thursday with an adult main", note: "Dine in, not in school holidays, some central branches left out.", url: "https://www.bellaitalia.co.uk/kids", checked: "2026-12-22" },
  { id: "tgi", chain: "tgi", place: "TGI Fridays", price: "Free", days: ALL, until: "2027-01-03", deal: "Free kids main with a full-price adult main, festive season", note: "Age 12 and under. Stripes Rewards members, once per member.", url: "https://www.tgifridays.co.uk/promotions/kids-eat-free", checked: "2026-12-22" },
  { id: "ask", chain: "ask", place: "ASK Italian", price: "Free", days: ALL, from: "2026-12-01", to: "2026-12-24", until: "2026-12-24", deal: "Kids eat free until Christmas Eve", note: "ASK Perks app users.", url: "https://www.askitalian.co.uk/offers/kids-eat-free", checked: "2026-12-22" },
  { id: "premierinn", place: "Premier Inn", price: "Free", days: ALL, until: RECHECK, deal: "Free kids breakfast when an adult buys a Premier Inn Breakfast", note: "Up to two children per adult. No stay needed at most sites.", url: "https://www.premierinn.com/gb/en/why/food.html", checked: "2026-12-14" },
  { id: "bananatree", few: true, place: "Banana Tree", price: "Free", days: [0], until: RECHECK, deal: "Kids eat free every Sunday", note: "With a full-price adult main.", url: "https://bananatree.co.uk/kids-eat-free", checked: "2026-12-10" },
  { id: "ramsay", few: true, place: "Gordon Ramsay Restaurants", price: "Free", days: ALL, until: RECHECK, deal: "Free kids main when an adult orders two à la carte courses", note: "Age 10 and under.", url: "https://www.gordonramsayrestaurants.com/terms-and-conditions/", checked: "2026-12-10" },
  { id: "asda", chain: "asda", place: "Asda Café", price: "£1", days: ALL, until: RECHECK, deal: "Kids meal for £1, no adult purchase needed", note: "Under 16s. A few cafés run a different deal, so ask.", site: "https://www.asda.com/", url: "https://storelocator.asda.com/north-west/chorley/bolton-street/cafe", checked: "2026-12-14" },
  { id: "hungryhorse", chain: "hungryhorse", place: "Hungry Horse", price: "£1", days: [1], until: RECHECK, deal: "Kids eat for £1 every Monday", note: "With each full-paying adult.", url: "https://www.hungryhorse.co.uk/deals/family-meal-deal", checked: "2026-12-14" },
  { id: "sizzling", chain: "sizzling", place: "Sizzling Pubs", price: "£1", days: [1, 2, 3, 4, 5], until: RECHECK, deal: "Kids meal for £1 with an adult main, Monday to Friday", note: "Ask your pub: some limit it.", url: "https://www.sizzlingpubs.co.uk/offers/kids-eat-for-1pound", checked: "2026-12-14" },
  { id: "harvester", chain: "harvester", place: "Harvester", price: "£1", days: ALL, from: "2026-12-27", to: "2027-01-03", until: "2027-01-03", deal: "Kids eat for £1 with a full-price adult main", note: "Voucher in the Harvester app.", url: "https://www.harvester.co.uk/offers/kidspound", checked: "2026-12-14" },
  { id: "ikea", chain: "ikea", place: "IKEA Restaurant", price: "95p", days: ALL, until: RECHECK, deal: "Kids meals from 95p", note: "No adult meal needed.", url: "https://www.ikea.com/gb/en/food/", site: "https://www.ikea.com/gb/en/", checked: "2026-12-10" },
];

// The calendar date in the UK, whatever the phone's own clock zone is.
export const ukDate = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
const weekday = (iso: string) => new Date(iso + "T12:00:00Z").getUTCDay();
export const addDays = (iso: string, n: number) => new Date(Date.parse(iso + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);
export const dayName = (iso: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...opts }).format(new Date(iso + "T12:00:00Z"));

// Every big supermarket is shut on Christmas Day and we have no restaurant confirmed as open, so nothing is promised that day.
export const onDay = (d: KidDeal, iso: string) => !iso.endsWith("-12-25") && iso <= d.until && (!d.from || iso >= d.from) && (!d.to || iso <= d.to) && d.days.includes(weekday(iso));
export const comingAfter = (iso: string) => KID_DEALS.filter(d => d.from && d.to && d.from > iso);

/** The coming seven days, leaving out `skip` (places with no branch near). `daily` runs on every open day; each day then names only what is extra. */
export function weekAhead(today: string, skip: (d: KidDeal) => boolean = () => false) {
  const names = (l: KidDeal[]) => [...new Set(l.map(d => d.place))];
  const days = [0, 1, 2, 3, 4, 5, 6].map(n => { const iso = addDays(today, n), on = KID_DEALS.filter(d => onDay(d, iso) && !skip(d)); return { iso, name: dayName(iso, { weekday: "long" }), free: names(on.filter(d => d.price === "Free")), low: names(on.filter(d => d.price !== "Free")) }; });
  const open = days.filter(d => d.free.length || d.low.length), always = (k: "free" | "low") => (open[0]?.[k] ?? []).filter(p => open.every(d => d[k].includes(p)));
  const daily = { free: always("free"), low: always("low") };
  return { daily, days: days.map(d => {
    const free = d.free.filter(p => !daily.free.includes(p)), low = d.low.filter(p => !daily.low.includes(p));
    const text = !d.free.length && !d.low.length ? "Closed on Christmas Day" : [`${d.free.length} free, ${d.low.length} for £1 or less`, free.length ? `Extra free: ${free.join(", ")}` : "", low.length ? `Extra for £1: ${low.join(", ")}` : ""].filter(Boolean).join(". ");
    return { ...d, text };
  }) };
}
export const KID_CHAINS = [...new Set(KID_DEALS.flatMap(d => (d.chain ? [d.chain] : [])))];

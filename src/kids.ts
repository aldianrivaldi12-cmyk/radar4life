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
  site?: string;         // the company's website, when it is not simply the front page of `url`'s domain
};
const ALL = [0, 1, 2, 3, 4, 5, 6];
const RECHECK = "2027-01-31";
export const KID_DEALS: KidDeal[] = [
  { id: "morrisons", place: "Morrisons Café", price: "Free", days: ALL, until: RECHECK, deal: "Free kids meal with an adult main of £5 or more", note: "Under 16s. Breakfasts or Classics menu.", url: "https://www.morrisons.com/terms/kids-eat-free-t-and-cs", site: "https://www.morrisons.com/", checked: "2026-12-14" },
  { id: "morrisons-kelloggs", place: "Morrisons Café", price: "Free", days: ALL, from: "2026-12-21", to: "2026-12-31", until: "2026-12-31", deal: "Free cereal and fruit in the school holidays", note: "Ask for a Kellogg's breakfast. While stocks last.", site: "https://www.morrisons.com/", url: "https://www.morrisons-corporate.com/media-centre/corporate-news/breakfasts-for-every-break-morrisons-partners-with-kelloggs-to-extend-popular-breakfast-club-for-every-school-holiday/", checked: "2026-12-14" },
  { id: "turtlebay", place: "Turtle Bay", price: "Free", days: ALL, until: RECHECK, deal: "Free kids main and pudding when an adult spends £15 or more", note: "One child per adult. Dine in, code in the app. Not on event days.", url: "https://turtlebay.co.uk/bay-club-terms", checked: "2026-12-14" },
  { id: "lasiguanas", place: "Las Iguanas", price: "Free", days: ALL, until: RECHECK, deal: "Kids eat free with an adult main", note: "Claim it in the app.", url: "https://www.iguanas.co.uk/kids", checked: "2026-12-10" },
  { id: "tgi", place: "TGI Fridays", price: "Free", days: ALL, until: "2027-01-03", deal: "Free kids main with a full-price adult main, festive season", note: "Age 12 and under. Stripes Rewards members, once per member.", url: "https://www.tgifridays.co.uk/promotions/kids-eat-free", checked: "2026-12-14" },
  { id: "ask", place: "ASK Italian", price: "Free", days: ALL, from: "2026-12-01", to: "2026-12-24", until: "2026-12-24", deal: "Kids eat free until Christmas Eve", note: "ASK Perks app users.", url: "https://www.askitalian.co.uk/offers/kids-eat-free", checked: "2026-12-14" },
  { id: "premierinn", place: "Premier Inn", price: "Free", days: ALL, until: RECHECK, deal: "Free kids breakfast when an adult buys a Premier Inn Breakfast", note: "Up to two children per adult. No stay needed at most sites.", url: "https://www.premierinn.com/gb/en/why/food.html", checked: "2026-12-14" },
  { id: "bananatree", place: "Banana Tree", price: "Free", days: [0], until: RECHECK, deal: "Kids eat free every Sunday", note: "With a full-price adult main.", url: "https://bananatree.co.uk/kids-eat-free", checked: "2026-12-10" },
  { id: "ramsay", place: "Gordon Ramsay Restaurants", price: "Free", days: ALL, until: RECHECK, deal: "Free kids main when an adult orders two à la carte courses", note: "Age 10 and under.", url: "https://www.gordonramsayrestaurants.com/terms-and-conditions/", checked: "2026-12-10" },
  { id: "asda", place: "Asda Café", price: "£1", days: ALL, until: RECHECK, deal: "Kids meal for £1, no adult purchase needed", note: "Under 16s. A few cafés run a different deal, so ask.", site: "https://www.asda.com/", url: "https://storelocator.asda.com/north-west/chorley/bolton-street/cafe", checked: "2026-12-14" },
  { id: "hungryhorse", place: "Hungry Horse", price: "£1", days: [1], until: RECHECK, deal: "Kids eat for £1 every Monday", note: "With each full-paying adult.", url: "https://www.hungryhorse.co.uk/deals/family-meal-deal", checked: "2026-12-14" },
  { id: "sizzling", place: "Sizzling Pubs", price: "£1", days: [1, 2, 3, 4, 5], until: RECHECK, deal: "Kids meal for £1 with an adult main, Monday to Friday", note: "Ask your pub: some limit it.", url: "https://www.sizzlingpubs.co.uk/offers/kids-eat-for-1pound", checked: "2026-12-14" },
  { id: "harvester", place: "Harvester", price: "£1", days: ALL, from: "2026-12-27", to: "2027-01-03", until: "2027-01-03", deal: "Kids eat for £1 with a full-price adult main", note: "Voucher in the Harvester app.", url: "https://www.harvester.co.uk/offers/kidspound", checked: "2026-12-14" },
  { id: "ikea", place: "IKEA Restaurant", price: "95p", days: ALL, until: RECHECK, deal: "Kids meals from 95p", note: "No adult meal needed.", url: "https://www.ikea.com/gb/en/food/", site: "https://www.ikea.com/gb/en/", checked: "2026-12-10" },
];

// The calendar date in the UK, whatever the phone's own clock zone is.
export const ukDate = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
const weekday = (iso: string) => new Date(iso + "T12:00:00Z").getUTCDay();
export const addDays = (iso: string, n: number) => new Date(Date.parse(iso + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);
export const dayName = (iso: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...opts }).format(new Date(iso + "T12:00:00Z"));

// Every big supermarket is shut on Christmas Day and we have no restaurant confirmed as open, so nothing is promised that day.
export const onDay = (d: KidDeal, iso: string) => !iso.endsWith("-12-25") && iso <= d.until && (!d.from || iso >= d.from) && (!d.to || iso <= d.to) && d.days.includes(weekday(iso));
export const comingAfter = (iso: string) => KID_DEALS.filter(d => d.from && d.from > iso);

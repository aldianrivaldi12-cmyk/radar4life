// The winter sales, shop by shop. Rules: "shop" means we read it on the shop's own page or press site; "reported" means a news or research site said so.
// A date a shop has not given is never shown as a date: it is listed under "No date yet" with what happened last year.
// Read 24 Dec 2026 (the owner's Chrome and the shops' own pages, after Muse gathered them) unless a row says otherwise.
export type Proof = "shop" | "reported";
export type Kind = "fashion" | "home" | "tech" | "beauty";
export type Sale = { id: string; shop: string; what: string; kinds: Kind[]; url: string; proof: Proof; src: string; read: string; start?: string; end?: string; note?: string; dayOnly?: boolean };

const YAHOO = "https://uk.style.yahoo.com/boxing-day-sales-2026-date-111625114.html";
const AOL = "https://www.aol.co.uk/articles/boxing-day-fashion-sales-2026-153210000.html";
const HOURS = "https://boxingdaydeals.co.uk/guides/boxing-day-opening-hours/";
const JL = "https://www.johnlewis.com/content/lifestyle/guide-to-winter-sale";
const own = (id: string, shop: string, what: string, kinds: Kind[], url: string, read: string): Sale => ({ id, shop, what, kinds, url, proof: "shop", src: url, read });

/** UK time is the same as UTC all winter. No end date given: the row drops out on 4 January unless it is read again. */
export const SALES: Sale[] = [
  { id: "jl", shop: "John Lewis", what: "Winter Sale", kinds: ["fashion", "home", "tech", "beauty"], url: JL, proof: "shop", src: JL, read: "2026-12-22", start: "2026-12-24T17:00:00Z", end: "2027-01-31T23:59:59Z", note: "Online first. Trafford and Stratford City shops join on 26 December, the rest on 27 December." },
  { ...own("next", "Next", "Sale: at least 50% off", ["fashion", "home"], "https://www.next.co.uk/", "2026-12-24"), start: "2026-12-24T16:00:00Z", note: "Online first, from 4pm. Shops join at 6am on 27 December in Scotland and on 28 December in England, Wales and Northern Ireland." },
  { ...own("ikea", "IKEA", "Up to 50% off hundreds of products", ["home"], "https://www.ikea.com/gb/en/", "2026-12-24"), end: "2027-01-17T23:59:59Z", note: "Members get an extra 10% off sale items in store." },
  { ...own("drmartens", "Dr. Martens", "Up to 40% off, online", ["fashion"], "https://www.drmartens.com/uk/en_gb/terms-conditions-promotions", "2026-12-24"), end: "2027-01-26T09:00:00Z" },
  { ...own("lush", "Lush", "Sale in shops, online and in the app", ["beauty"], "https://www.lush.com/uk/en/a/uk-sale-terms-and-conditions", "2026-12-24"), start: "2026-12-26T00:00:00Z", dayOnly: true, end: "2027-01-25T23:59:59Z", note: "Or until the stock runs out." },
  own("habitat", "Habitat", "Up to 50% off selected homeware", ["home"], "https://www.habitat.co.uk/events/sale", "2026-12-24"),
  own("whitestuff", "White Stuff", "Women's sale up to 50% off", ["fashion"], "https://www.whitestuff.com/browse/collection/womens-sale", "2026-12-24"),
  own("mango", "Mango", "Men's sale up to 50% off", ["fashion"], "https://shop.mango.com/gb/en/c/men/sale-50-off/3b6679e9", "2026-12-24"),
  own("wayfair", "Wayfair", "Early Boxing Day Sale, sofas from £265", ["home"], "https://www.wayfair.co.uk/", "2026-12-25"),
  own("office", "Office", "Boxing Day Sale on shoes", ["fashion"], "https://www.office.co.uk/view/category/office_catalog/807", "2026-12-24"),
  { ...own("smyths", "Smyths Toys", "PlayStation Festive Sale", ["tech"], "https://www.smythstoys.com/uk/en-gb", "2026-12-24"), end: "2027-01-04T23:59:59Z" },
  { ...own("spacenk", "Space NK", "Winter Sale", ["beauty"], "https://help.spacenk.com/hc/en-us/articles/41288557359389-25-Off-REFY-Christmas-Collection", "2026-12-24"), end: "2027-01-19T23:59:59Z" },
  own("boots", "Boots", "The Big Boots Sale", ["beauty"], "https://www.boots.com/", "2026-12-24"),
  own("ms", "M&S", "Sale up to 50% off clothes and homeware", ["fashion", "home"], "https://www.marksandspencer.com/", "2026-12-24"),
  own("harrods", "Harrods", "Sale up to 50% off", ["fashion"], "https://www.harrods.com/en-gb/sale/men", "2026-12-24"),
  own("goldsmiths", "Goldsmiths", "Up to 50% off watches and diamond jewellery", ["fashion"], "https://www.goldsmiths.co.uk/", "2026-12-24"),
  own("argos", "Argos", "Up to 50% off selected furniture and bedding", ["home"], "https://www.argos.co.uk/events/home-offers", "2026-12-24"),
  own("sportsdirect", "Sports Direct", "Boxing Day Deals", ["fashion"], "https://www.sportsdirect.com/sale/boxing-day-deals", "2026-12-24"),
  own("superdry", "Superdry", "Winter Sale up to 50% off", ["fashion"], "https://www.superdry.com/outlet/womens/", "2026-12-24"),
  { id: "rl", shop: "Ralph Lauren", what: "Up to 50% off selected lines", kinds: ["fashion", "home"], url: "https://www.ralphlauren.co.uk", proof: "reported", src: YAHOO, read: "2026-12-17", end: "2027-01-12T23:59:59Z" },
  { id: "mk", shop: "Michael Kors", what: "Winter sale on selected bags, shoes and clothes", kinds: ["fashion"], url: "https://www.michaelkors.co.uk", proof: "reported", src: YAHOO, read: "2026-12-17", end: "2027-02-02T23:59:59Z" },
  { id: "google", shop: "Google Store", what: "Up to £350 off Pixel 10", kinds: ["tech"], url: "https://store.google.com/gb/", proof: "reported", src: YAHOO, read: "2026-12-17", end: "2027-01-05T23:59:59Z", note: "Pixel 11 offers end earlier, on 31 December." },
  { id: "dyson", shop: "Dyson", what: "Up to £240 off selected products", kinds: ["home", "tech", "beauty"], url: "https://www.dyson.co.uk/en", proof: "reported", src: YAHOO, read: "2026-12-17" },
  { id: "asos", shop: "ASOS", what: "Up to 80% off selected items", kinds: ["fashion"], url: "https://www.asos.com", proof: "reported", src: AOL, read: "2026-12-22", note: "Its Boxing Day sale had not started when we looked." },
  // Only the day is known, so it is never shown as a countdown.
  { id: "massimo", shop: "Massimo Dutti", what: "Boxing Day sale", kinds: ["fashion"], url: "https://www.massimodutti.com/gb/", proof: "reported", src: AOL, read: "2026-12-22", start: "2026-12-26T00:00:00Z", dayOnly: true },
  own("dunelm", "Dunelm", "Sale up to 50% off", ["home"], "https://www.dunelm.com/category/sale/all-sale", "2026-12-24"),
  own("allsaints", "AllSaints", "Extra 20% off sale", ["fashion"], "https://www.allsaints.com/women/sale/", "2026-12-24"),
  own("mountain", "Mountain Warehouse", "Winter Sale up to 70% off", ["fashion"], "https://www.mountainwarehouse.com/clearance/", "2026-12-24"),
  own("boden", "Boden", "Sale up to 50% off", ["fashion"], "https://www.boden.com/collections/womens-sale", "2026-12-24"),
  own("whistles", "Whistles", "Sale up to 60% off", ["fashion"], "https://www.whistles.com/sale/", "2026-12-24"),
  own("seasalt", "Seasalt", "Sale up to 50% off", ["fashion"], "https://www.seasaltcornwall.com/sale/all-sale", "2026-12-24"),
  own("bonas", "Oliver Bonas", "Sale up to 50% off", ["fashion", "home"], "https://www.oliverbonas.com/sale", "2026-12-24"),
  own("sephora", "Sephora UK", "Up to 60% off gift sets", ["beauty"], "https://www.sephora.co.uk/offers", "2026-12-10"),
  own("heals", "Heal's", "Home accessories up to 50% off", ["home"], "https://www.heals.com/collections/home-accessories-clearance", "2026-12-25"),
];

/** No 2026 date from the shop when we looked. `day` is last year's date, used only to order the list. */
export const WAITING: { shop: string; last: string; day: string; kinds: Kind[]; url: string }[] = [
  { shop: "Zara", last: "Christmas Day, 6pm online", day: "12-25T18", kinds: ["fashion"], url: "https://www.zara.com/uk/" },
  { shop: "Currys", last: "26 December", day: "12-26T01", kinds: ["tech", "home"], url: "https://www.currys.co.uk" },
  { shop: "AO", last: "26 December", day: "12-26T02", kinds: ["tech", "home"], url: "https://ao.com" },
];

export const HOURS_26: { shop: string; open: boolean; line: string; src: string; proof: Proof }[] = [
  { shop: "Sainsbury's", open: true, line: "Most supermarkets 9am to 6pm", src: HOURS, proof: "reported" },
  { shop: "Morrisons", open: true, line: "Supermarkets 9am to 6pm", src: HOURS, proof: "reported" },
  { shop: "Asda", open: true, line: "Large stores from 9am, to 6pm or 7pm", src: HOURS, proof: "reported" },
  { shop: "Tesco", open: true, line: "Extra and Express open. Many Superstores closed", src: HOURS, proof: "reported" },
  { shop: "John Lewis", open: true, line: "Trafford and Stratford City only", src: JL, proof: "shop" },
  { shop: "Aldi", open: false, line: "All stores. Back on Sunday 27 December", src: "https://www.aldipresscentre.co.uk/business-news/aldi-to-give-store-colleagues-boxing-day-off-this-christmas/", proof: "shop" },
  { shop: "Lidl", open: false, line: "Most stores. Inside the M25: 10am to 6pm", src: "https://londonstreets.uk/supermarket-christmas-opening-hours-london-2026/", proof: "reported" },
  { shop: "M&S", open: false, line: "Main stores. Outlets and some small shops open", src: HOURS, proof: "reported" },
  { shop: "Waitrose", open: false, line: "Supermarkets", src: HOURS, proof: "reported" },
  { shop: "Next", open: false, line: "Back on 27 December in Scotland, 28 December elsewhere", src: "https://www.next.co.uk/", proof: "shop" },
];

const T = (s: string) => Date.parse(s) / 1000;
const FALLBACK_END = T("2027-01-04T00:00:00Z");
export const SALES_OVER = T("2027-02-01T00:00:00Z");
/** Home shows its strip only through the busy fortnight. */
export const STRIP_OVER = FALLBACK_END;
export const startOf = (s: Sale) => (s.start ? T(s.start) : 0);
export const endOf = (s: Sale) => (s.end ? T(s.end) : FALLBACK_END);
export function split(now: number) {
  const on = SALES.filter(s => endOf(s) > now);
  return { live: on.filter(s => startOf(s) <= now), next: on.filter(s => startOf(s) > now).sort((a, b) => startOf(a) - startOf(b)) };
}
export function gap(sec: number): [number, string][] {
  const s = Math.max(0, Math.floor(sec)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d > 0 ? [[d, d === 1 ? "day" : "days"], [h, h === 1 ? "hour" : "hours"], [m, "min"]] : [[h, h === 1 ? "hour" : "hours"], [m, "min"], [s % 60, "sec"]];
}
export function saleIcs(s: Sale): string {
  const z = (t: number) => new Date(t * 1000).toISOString().replace(/[-:]|\.\d{3}/g, ""), at = startOf(s);
  const e = (t: string) => t.replace(/([\\;,])/g, "\\$1");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Radar4Life//Sales//EN", "BEGIN:VEVENT", `UID:r4l-sale-${s.id}@radar4life.com`, `DTSTAMP:${z(Math.floor(Date.now() / 1000))}`,
    `DTSTART:${z(at)}`, `DTEND:${z(at + 1800)}`, `SUMMARY:${e(`${s.shop} ${s.what} starts`)}`, `URL:${s.url}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Sale starts soon", "TRIGGER:-PT10M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n") + "\r\n";
}

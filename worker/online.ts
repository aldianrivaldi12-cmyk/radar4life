import type { Candidate } from "./collector";

/*
  Curated online offers: checked by hand against the brand's own page (Muse research, job 15, verified 3 Dec 2026).
  Link-only: we show the offer and send people to the brand's official page. No affiliate links, no tracking.
  Honesty rules: an offer disappears 14 days after its last check, or on its own end date if that is earlier, so a stale
  code never stays on the radar. "Checked ... ago" shows the real check date, not the sync date.
  To refresh: re-verify a row, then update its `checked` date.
*/
type Row = {
  title: string; brand: string; kind: "free" | "coupons" | "deals" | "clearance"; category: Candidate["category"];
  label: string; url: string; until?: string; checked: string; website?: string; days?: number;
};

const ROWS: Row[] = [
  { title: "Free blind samples (up to 10)", brand: "Swift Direct Blinds", kind: "free", category: "home", label: "Free samples", url: "https://www.swiftdirectblinds.co.uk/samples/", checked: "2026-12-03" },
  { title: "Free blind samples (up to 10)", brand: "Blinds 2go", kind: "free", category: "home", label: "Free samples", url: "https://www.blinds-2go.co.uk/samples", checked: "2026-12-03" },
  { title: "Free fabric samples (up to 8)", brand: "Hillarys", kind: "free", category: "home", label: "Free samples", url: "https://www.hillarys.co.uk/how-to-order-samples/", checked: "2026-12-03" },
  { title: "Free flooring samples (up to 6)", brand: "Amtico", kind: "free", category: "home", label: "Free samples", url: "https://www.amtico.com/samples/", checked: "2026-12-03" },
  { title: "Free fabric swatches (6)", brand: "Loaf", kind: "free", category: "home", label: "Free swatches", url: "https://loaf.com/swatches", checked: "2026-12-03" },
  { title: "Free sample pack and 50p voucher (1 per 6 months)", brand: "TENA", kind: "free", category: "shopping", label: "Free sample", url: "https://www.tena.co.uk/men/products/full-terms", checked: "2026-12-03" },
  { title: "Free Felix Gravy Time 40g sample (first 120,000)", brand: "Felix (Purina)", kind: "free", category: "shopping", label: "Free sample", url: "https://www.purina.co.uk/brands/felix/gravy-time-sampling-terms", until: "2026-12-31", checked: "2026-12-03" },
  { title: "Free Adventuros training treats 40g sample (first 39,500)", brand: "Adventuros (Purina)", kind: "free", category: "shopping", label: "Free sample", url: "https://www.purina.co.uk/brands/adventuros/training-treat-sampling-terms", until: "2026-12-31", checked: "2026-12-03" },
  { title: "20% off first order, max £100 (code FIRSTORDER)", brand: "BannerBuzz", kind: "coupons", category: "shopping", label: "20% off", url: "https://www.bannerbuzz.co.uk/welcome-offer", checked: "2026-12-03" },
  { title: "15% off welcome offer (code WELCOME15)", brand: "Rangers Shop (Castore)", kind: "coupons", category: "fashion", label: "15% off", url: "https://shop.rangers.co.uk/pages/15-off-welcome-offer-terms-and-conditions", checked: "2026-12-03" },
  { title: "10% off for students, max £5 per order (code STUDENT10)", brand: "Deliveroo", kind: "coupons", category: "food", label: "10% off", url: "https://a.storyblok.com/f/62776/x/6482857f05/student-faqs-_-terms-all-markets.pdf", until: "2027-08-31", checked: "2026-12-03" },
  { title: "20% off Bills for students, automatic", brand: "Deliveroo", kind: "deals", category: "food", label: "20% off", url: "https://a.storyblok.com/f/62776/x/6482857f05/student-faqs-_-terms-all-markets.pdf", until: "2027-08-31", checked: "2026-12-03" },
  { title: "£20 off first online shop over £60 (code new20)", brand: "Morrisons", kind: "coupons", category: "supermarket", label: "£20 off", url: "https://morrisons.com/terms/new20", until: "2027-01-24", checked: "2026-12-03" },
  { title: "Surprise Bag of food that would be thrown away, often £2.99", brand: "Too Good To Go", kind: "deals", category: "food", label: "From about £2.99", url: "https://www.toogoodtogo.com/en-gb", website: "https://www.toogoodtogo.com/en-gb", checked: "2026-12-03" },
  { title: "Free food from shops and neighbours, via the app", brand: "Olio", kind: "free", category: "food", label: "Free via app", url: "https://olioapp.com/", website: "https://olioapp.com/", checked: "2026-12-03" },
  { title: "Up to 75% off near-expiry food", brand: "Gander", kind: "deals", category: "food", label: "Up to 75% off", url: "https://gander.co/", website: "https://gander.co/", checked: "2026-12-03" },
  { title: "Free items from your local group", brand: "Freegle", kind: "free", category: "community", label: "Free items", url: "https://www.ilovefreegle.org/", website: "https://www.ilovefreegle.org/", checked: "2026-12-03" },
  // Retailer offers: prices and stock change fast, so they expire 7 days after their last check (checked 5 Dec 2026 on each retailer's own offers page).
  { title: "Mix & Match any 3 for £6 cleaning", brand: "Asda", kind: "deals", category: "supermarket", label: "3 for £6", url: "https://groceries.asda.com/offers", checked: "2026-12-05", days: 7 },
  { title: "Buy 6 or more wine, save 25%", brand: "Asda", kind: "deals", category: "supermarket", label: "25% off wine", url: "https://groceries.asda.com/offers", checked: "2026-12-05", days: 7 },
  { title: "DOMYOS folding treadmill, £200 off", brand: "Decathlon", kind: "deals", category: "shopping", label: "£499.99, was £699.99", url: "https://decathlon.co.uk/deals", checked: "2026-12-05", days: 7 },
  { title: "Football Flick 8ft x 4ft goal, 50% off", brand: "Decathlon", kind: "deals", category: "shopping", label: "£29.99, was £59.99", url: "https://decathlon.co.uk/deals", checked: "2026-12-05", days: 7 },
  { title: "Birkenstock Blair clog, save 40%", brand: "Schuh", kind: "deals", category: "fashion", label: "£89.99, was £150", url: "https://www.schuh.co.uk/sale/", checked: "2026-12-05", days: 7 },
  { title: "UGG Classic Micro boots, save 31%", brand: "Schuh", kind: "deals", category: "fashion", label: "£74.99, was £110", url: "https://www.schuh.co.uk/sale/", checked: "2026-12-05", days: 7 },
  { title: "Clearance: up to 91% off RRP", brand: "TK Maxx", kind: "clearance", category: "fashion", label: "Up to 91% off", url: "https://www.tkmaxx.com/uk/en/clearance/view-all-clearance/c/05010001", checked: "2026-12-05", days: 7 },
  { title: "Adidas Superstar Crib trainers, save 77%", brand: "TK Maxx", kind: "clearance", category: "fashion", label: "£6.50, was £14.99", url: "https://www.tkmaxx.com/uk/en/clearance/view-all-clearance/c/05010001", checked: "2026-12-05", days: 7 },
  { title: "Vinyl multibuy: 3 for £66", brand: "HMV", kind: "deals", category: "entertainment", label: "3 for £66", url: "https://hmv.com/store/hmv-offers", checked: "2026-12-05", days: 7 },
  { title: "CD multibuy: 2 for £22", brand: "HMV", kind: "deals", category: "entertainment", label: "2 for £22", url: "https://hmv.com/store/hmv-offers", checked: "2026-12-05", days: 7 },
  { title: "Meal Deal Plus: 4 items for £5.59, in store", brand: "McDonald's", kind: "deals", category: "food", label: "£5.59", url: "https://www.mcdonalds.com/gb/en-gb.html", checked: "2026-12-05", days: 7 },
  { title: "Snack Wrap £1.99 on the Saver Menu", brand: "McDonald's", kind: "deals", category: "food", label: "£1.99", url: "https://www.mcdonalds.com/gb/en-gb.html", checked: "2026-12-05", days: 7 },
  { title: "£10 voucher with a qualifying purchase, off your next £50+ order", brand: "Currys", kind: "deals", category: "tech", label: "£10 voucher", url: "https://www.currys.co.uk/deals", until: "2026-12-22", checked: "2026-12-05", days: 7 },
  { title: "Lenovo IdeaPad Slim 3 laptop £499, save £180", brand: "Currys", kind: "deals", category: "tech", label: "£499, save £180", url: "https://www.currys.co.uk/epic-deals", checked: "2026-12-05", days: 7 },
  { title: "15% off any indoor furniture", brand: "B&M", kind: "deals", category: "home", label: "15% off", url: "https://www.bmstores.co.uk/offers", checked: "2026-12-05", days: 7 },
  { title: "2 for £20 on selected Christmas toys", brand: "B&M", kind: "deals", category: "family", label: "2 for £20", url: "https://www.bmstores.co.uk/offers", checked: "2026-12-05", days: 7 },
  { title: "3 for 2 mix and match deals", brand: "Boots", kind: "deals", category: "beauty", label: "3 for 2", url: "https://www.boots.com/offers", checked: "2026-12-05", days: 7 },
  { title: "Offer code GIFTWELL", brand: "Boots", kind: "coupons", category: "beauty", label: "Code GIFTWELL", url: "https://www.boots.com/offers", checked: "2026-12-05", days: 7 },
  { title: "Iceland Turkey Breast Joint 800g half price", brand: "Iceland", kind: "deals", category: "supermarket", label: "£6.50, was £13", url: "https://www.iceland.co.uk/offers", checked: "2026-12-05", days: 7 },
  { title: "BILLY bookcase £25 (was £35), in store", brand: "IKEA", kind: "deals", category: "home", label: "£25, was £35", url: "https://www.ikea.com/gb/en/offers/", until: "2026-12-20", checked: "2026-12-05", days: 7 },
  { title: "£20 voucher with a real Christmas tree", brand: "IKEA", kind: "deals", category: "home", label: "£20 voucher", url: "https://www.ikea.com/gb/en/offers/", checked: "2026-12-05", days: 7 },
  { title: "30% off selected Superdry", brand: "M&S", kind: "deals", category: "fashion", label: "30% off", url: "https://www.marksandspencer.com/c/offers", checked: "2026-12-05", days: 7 },
  { title: "2 for £30 on selected Regatta fleeces", brand: "M&S", kind: "deals", category: "fashion", label: "2 for £30", url: "https://www.marksandspencer.com/c/offers", checked: "2026-12-05", days: 7 },
  { title: "Up to 60% off clothing sale", brand: "New Look", kind: "clearance", category: "fashion", label: "Up to 60% off", url: "https://www.newlook.com/uk/sale", checked: "2026-12-05", days: 7 },
  { title: "2 for £30 knitwear", brand: "New Look", kind: "deals", category: "fashion", label: "2 for £30", url: "https://www.newlook.com/uk/sale", checked: "2026-12-05", days: 7 },
  { title: "Up to 20% off paperbacks", brand: "Waterstones", kind: "deals", category: "shopping", label: "Up to 20% off", url: "https://www.waterstones.com/offers", checked: "2026-12-05", days: 7 },
];

const DAY = 86400;
const ymd = (s: string, endOfDay = false) => Math.floor(Date.parse(s + "T00:00:00Z") / 1000) + (endOfDay ? DAY - 1 : 0);

export function onlineOffers(nowSec: number): Candidate[] {
  const out: Candidate[] = [];
  for (const r of ROWS) {
    const checked = ymd(r.checked);
    const end = Math.min(checked + (r.days ?? 14) * DAY, r.until ? ymd(r.until, true) : Infinity);
    if (end <= nowSec) continue;
    out.push({
      extId: `curated:${r.brand}:${r.title}`.slice(0, 190),
      type: r.kind, category: r.category, title: r.title, placeName: r.brand, startAt: checked, endAt: end,
      valueLabel: r.label, sourceUrl: r.url, website: r.website, online: true, checkedAt: checked,
    });
  }
  return out;
}

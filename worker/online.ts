import type { Candidate } from "./collector";

/*
  Curated online offers: checked by hand against the brand's own page (Muse research, job 15, verified 3 Dec 2026).
  Link-only: we show the offer and send people to the brand's official page. No affiliate links, no tracking.
  Honesty rules: an offer disappears 14 days after its last check, or on its own end date if that is earlier, so a stale
  code never stays on the radar. "Checked ... ago" shows the real check date, not the sync date.
  To refresh: re-verify a row, then update its `checked` date.
*/
type Row = {
  title: string; brand: string; kind: "free" | "coupons" | "deals"; category: Candidate["category"];
  label: string; url: string; until?: string; checked: string; website?: string;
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
];

const DAY = 86400;
const ymd = (s: string, endOfDay = false) => Math.floor(Date.parse(s + "T00:00:00Z") / 1000) + (endOfDay ? DAY - 1 : 0);

export function onlineOffers(nowSec: number): Candidate[] {
  const out: Candidate[] = [];
  for (const r of ROWS) {
    const checked = ymd(r.checked);
    const end = Math.min(checked + 14 * DAY, r.until ? ymd(r.until, true) : Infinity);
    if (end <= nowSec) continue;
    out.push({
      extId: `curated:${r.brand}:${r.title}`.slice(0, 190),
      type: r.kind, category: r.category, title: r.title, placeName: r.brand, startAt: checked, endAt: end,
      valueLabel: r.label, sourceUrl: r.url, website: r.website, online: true, checkedAt: checked,
    });
  }
  return out;
}

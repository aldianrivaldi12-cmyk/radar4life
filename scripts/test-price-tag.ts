// node scripts/test-price-tag.ts: the big figure on a card must say what the label says.
import { priceTag, freeForAll } from "../src/priceTag.ts";
const T: [string, string | null][] = [
  ["£4.45", "|£4.45|"], ["£4.00", "|£4|"], ["20% off", "|20%|off"], ["Up to 70% Off", "Up to|70%|Off"], ["2 for £13", "2 for|£13|"],
  ["Veg 1p, More Card", "Veg|1p|More Card"], ["Half price or less", "|½|price or less"], ["1/3 off rail fares", "|⅓|off rail fares"], ["3 for 2", "|3 for 2|"],
  ["£6.50, was £14.99", "|£6.50|was £14.99"], ["Free with adult main", "|Free|with adult main"], ["Under-2s free", "Under-2s|Free|"], ["Kids eat free", "Kids eat|Free|"],
  ["From £15 under-25s", "From|£15|under-25s"], ["Free delivery £30+", "|Free|delivery £30+"], ["Bucket with £5 spend", null], ["Free with £25 spend", "|Free|with £25 spend"],
  ["£20/mo", "|£20|a month"], ["Water bill 25-50% off", "Water bill|25–50%|off"], ["£100-£300", "|£100–£300|"], ["Energy Fund grants", null], ["Pension Credit £238/wk", "Pension Credit|£238|a week"],
  ["2-for-1 Tue-Wed", "|2 for 1|Tue-Wed"], ["Youth fares from €15", "Youth fares from|€15|"], ["16-25s £5 tickets", "16-25s|£5|tickets"], ["£499, save £180", "|£499|save £180"], ["Turkey £3/kg Nectar", "Turkey|£3|a kilo Nectar"],
  ["Kids from 95p", "Kids from|95p|"], ["Free to use", "|Free|to use"], ["10 for £10", "10 for|£10|"], ["£20 for 16-35s", "|£20|for 16-35s"],
];
let bad = 0;
const show = (l: string, t = "") => { const r = priceTag(l, t); return r && `${r.pre}|${r.big}|${r.post}`; };
for (const [l, want] of T) if (show(l) !== want) { bad++; console.log("WRONG", l, "->", show(l), "wanted", want); }
if (show("Code GIFTWELL", "20% off gifts") !== "|20%|off with code") { bad++; console.log("WRONG code", show("Code GIFTWELL", "20% off gifts")); }
if (show("£24", "Palace Pier wristband online from £24") !== "From|£24|") { bad++; console.log("WRONG from"); }
if (freeForAll({ title: "SEA LIFE: under-2s go free", valueLabel: "Under-2s free" }) || !freeForAll({ title: "Jubilee Library: free to use", valueLabel: "Free to use" })) { bad++; console.log("WRONG freeForAll"); }
console.log(bad ? `${bad} wrong` : `${T.length + 3} right`); process.exit(bad ? 1 : 0);
